import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

export type AudioExtractionResult = {
  audioUrl: string;
  title: string;
  thumbnail: string;
};

type NativeExtractionResult = {
  audioUrl?: string;
  title?: string;
  thumbnail?: string;
  code?: string;
  message?: string;
};

type NativeAudioExtractor = {
  ensureYtDlpUpdated(baseUrl: string): Promise<{
    latest: string;
    installed: string;
    updated: boolean;
    abi: string;
    binaryPath: string;
  }>;
  extractAudioFromYoutube(url: string): Promise<NativeExtractionResult>;
};

export class AudioExtractionError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AudioExtractionError';
    this.code = code;
  }
}

const ERROR_MESSAGE_BY_CODE: Record<string, string> = {
  INVALID_URL: 'Invalid YouTube URL.',
  UNSUPPORTED_PLATFORM: 'Native extraction is currently available on Android only.',
  MODULE_NOT_AVAILABLE: 'Audio extraction module is not registered in this build.',
  INVALID_BASE_URL: 'Missing or invalid yt-dlp update base URL.',
  UPDATE_CHECK_FAILED: 'Unable to check yt-dlp updates.',
  BINARY_DOWNLOAD_FAILED: 'Unable to download yt-dlp binary update.',
  BINARY_NOT_FOUND: 'yt-dlp binary is unavailable. Reopen the app to retry update.',
  MODULE_CONTEXT_ERROR: 'Android module context is unavailable.',
  NETWORK_ERROR: 'Network error while fetching video metadata.',
  VIDEO_PRIVATE: 'This video is private and cannot be played.',
  VIDEO_RESTRICTED: 'This video is restricted and cannot be played.',
  NO_AUDIO_STREAM: 'No audio stream was found for this video.',
  EXTRACTION_FAILED: 'Unable to extract audio from this URL.',
};

const mapError = (error: unknown): AudioExtractionError => {
  if (error instanceof AudioExtractionError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : 'Unknown extraction error';

  // Native layer may throw prefixed message: CODE: message
  const prefixedMatch = rawMessage.match(/^([A-Z_]+):\s*(.*)$/);
  if (prefixedMatch) {
    const [, code, detail] = prefixedMatch;
    const fallback = ERROR_MESSAGE_BY_CODE[code] ?? ERROR_MESSAGE_BY_CODE.EXTRACTION_FAILED;
    return new AudioExtractionError(code, detail || fallback);
  }

  if (/private/i.test(rawMessage)) {
    return new AudioExtractionError('VIDEO_PRIVATE', ERROR_MESSAGE_BY_CODE.VIDEO_PRIVATE);
  }

  if (/restricted|unavailable|not available in your country|age/i.test(rawMessage)) {
    return new AudioExtractionError('VIDEO_RESTRICTED', ERROR_MESSAGE_BY_CODE.VIDEO_RESTRICTED);
  }

  if (/audio/i.test(rawMessage) && /not found|none|missing|stream/i.test(rawMessage)) {
    return new AudioExtractionError('NO_AUDIO_STREAM', ERROR_MESSAGE_BY_CODE.NO_AUDIO_STREAM);
  }

  if (/network|timed out|timeout|host|connection|internet/i.test(rawMessage)) {
    return new AudioExtractionError('NETWORK_ERROR', ERROR_MESSAGE_BY_CODE.NETWORK_ERROR);
  }

  return new AudioExtractionError('EXTRACTION_FAILED', ERROR_MESSAGE_BY_CODE.EXTRACTION_FAILED);
};

let nativeExtractor: NativeAudioExtractor | null = null;

const inferBaseUrl = (): string => {
  const baseFromExplicit = process.env.EXPO_PUBLIC_YTDLP_BASE_URL?.trim();
  if (baseFromExplicit) return baseFromExplicit.replace(/\/$/, '');

  const baseFromBinary = process.env.EXPO_PUBLIC_YTDLP_BINARY_BASE_URL?.trim();
  if (baseFromBinary) return baseFromBinary.replace(/\/$/, '');

  const checkUrl = process.env.EXPO_PUBLIC_YTDLP_UPDATE_CHECK_URL?.trim();
  if (checkUrl) {
    return checkUrl.replace(/\/check-updates\/?$/, '').replace(/\/$/, '');
  }

  throw new AudioExtractionError('INVALID_BASE_URL', ERROR_MESSAGE_BY_CODE.INVALID_BASE_URL);
};

const getNativeExtractor = (): NativeAudioExtractor => {
  if (nativeExtractor) return nativeExtractor;

  try {
    nativeExtractor = requireNativeModule<NativeAudioExtractor>('AudioExtractor');
    return nativeExtractor;
  } catch {
    throw new AudioExtractionError(
      'MODULE_NOT_AVAILABLE',
      ERROR_MESSAGE_BY_CODE.MODULE_NOT_AVAILABLE
    );
  }
};

const normalizeResult = (raw: NativeExtractionResult): AudioExtractionResult => {
  if (raw.code) {
    throw new AudioExtractionError(
      raw.code,
      raw.message || ERROR_MESSAGE_BY_CODE[raw.code] || ERROR_MESSAGE_BY_CODE.EXTRACTION_FAILED
    );
  }

  const audioUrl = raw.audioUrl?.trim();
  if (!audioUrl) {
    throw new AudioExtractionError('NO_AUDIO_STREAM', ERROR_MESSAGE_BY_CODE.NO_AUDIO_STREAM);
  }

  return {
    audioUrl,
    title: raw.title?.trim() || 'Unknown',
    thumbnail: raw.thumbnail?.trim() || '',
  };
};

const isLikelyYouTubeUrl = (url: string) =>
  /(^https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(url);

export const extractAudioFromYoutube = async (url: string): Promise<AudioExtractionResult> => {
  if (!url || !isLikelyYouTubeUrl(url)) {
    throw new AudioExtractionError('INVALID_URL', ERROR_MESSAGE_BY_CODE.INVALID_URL);
  }

  if (Platform.OS !== 'android') {
    throw new AudioExtractionError(
      'UNSUPPORTED_PLATFORM',
      ERROR_MESSAGE_BY_CODE.UNSUPPORTED_PLATFORM
    );
  }

  try {
    const extractor = getNativeExtractor();
    const raw = await extractor.extractAudioFromYoutube(url);
    return normalizeResult(raw);
  } catch (error) {
    throw mapError(error);
  }
};

export const checkForExtractorUpdatesOnAppOpen = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;

  try {
    const extractor = getNativeExtractor();
    const baseUrl = inferBaseUrl();
    await extractor.ensureYtDlpUpdated(baseUrl);
  } catch (error) {
    // Silent fail: startup update check should never block app load.
    // Extraction call path will still raise actionable errors if binary is unavailable.
    console.warn('[audio-extractor] startup update check failed', mapError(error));
  }
};
