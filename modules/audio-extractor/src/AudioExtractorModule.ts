import { requireNativeModule } from "expo-modules-core";

type NativeExtractionResult = {
  audioUrl?: string;
  title?: string;
  thumbnail?: string;
  code?: string;
  message?: string;
};

type AudioExtractorNativeModule = {
  extractAudioFromYoutube(url: string): Promise<NativeExtractionResult>;
};

export default requireNativeModule<AudioExtractorNativeModule>("AudioExtractor");
