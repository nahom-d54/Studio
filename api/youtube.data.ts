import axios from 'axios';

type Link = {
  id: string;
  created_at: string;
  url: string;
  user_id: string;
};

type YTVideo = {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
};

type YTPlaylist = {
  id: string;
  title: string;
  thumbnail: string;
};

type YTSubscription = {
  id: string;
  title: string;
  thumbnail: string;
};

type YTSearchResult = {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
};

type AuthMode = {
  accessToken?: string | null;
};

const authHeaders = (accessToken?: string | null) =>
  accessToken
    ? {
        Authorization: `Bearer ${accessToken}`,
      }
    : undefined;

export const fetchYTData = async (links: Link[], options?: AuthMode): Promise<YTVideo[]> => {
  try {
    if (!links || links.length === 0) return [];
    const accessToken = options?.accessToken ?? null;

    const extractVideoId = (url: string) => {
      const regex = /(?:youtube\.com\/.*v=|youtu\.be\/)([0-9A-Za-z_-]{11})/;
      const match = url.match(regex);
      return match ? match[1] : null;
    };

    // Extract unique, valid video IDs
    const videoIds = Array.from(
      new Set(links.map((link) => extractVideoId(link.url)).filter(Boolean))
    ) as string[];

    console.log('Extracted video IDs:', videoIds);

    if (!videoIds.length) return [];

    // Limit to 50 IDs per YouTube API request
    const limitedVideoIds = videoIds.slice(0, 50);

    if (!accessToken && !process.env.EXPO_PUBLIC_YT_KEY) {
      console.error('YouTube API key is missing!');
      return [];
    }

    console.log('Making YT API request with IDs:', limitedVideoIds);

    const response = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      headers: authHeaders(accessToken),
      params: {
        part: 'snippet',
        id: limitedVideoIds.join(','),
        ...(accessToken ? {} : { key: process.env.EXPO_PUBLIC_YT_KEY }),
      },
    });

    console.log('YT API Response items:', response.data.items);

    const videos: YTVideo[] = response.data.items.map((item: any) => ({
      videoId: item.id,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails.high.url,
    }));

    console.log('Mapped videos:', videos);

    return videos;
  } catch (error: any) {
    console.log('YT Fetch Error:', error.response?.data || error.message || error);
    return [];
  }
};

export const fetchMyPlaylists = async (accessToken: string): Promise<YTPlaylist[]> => {
  const response = await axios.get('https://www.googleapis.com/youtube/v3/playlists', {
    headers: authHeaders(accessToken),
    params: {
      part: 'snippet',
      mine: true,
      maxResults: 15,
    },
  });

  return (response.data.items ?? []).map((item: any) => ({
    id: item.id,
    title: item?.snippet?.title ?? 'Untitled playlist',
    thumbnail:
      item?.snippet?.thumbnails?.high?.url ?? item?.snippet?.thumbnails?.default?.url ?? '',
  }));
};

export const fetchMySubscriptions = async (accessToken: string): Promise<YTSubscription[]> => {
  const response = await axios.get('https://www.googleapis.com/youtube/v3/subscriptions', {
    headers: authHeaders(accessToken),
    params: {
      part: 'snippet',
      mine: true,
      maxResults: 15,
    },
  });

  return (response.data.items ?? []).map((item: any) => ({
    id: item.id,
    title: item?.snippet?.title ?? 'Unknown channel',
    thumbnail:
      item?.snippet?.thumbnails?.high?.url ?? item?.snippet?.thumbnails?.default?.url ?? '',
  }));
};

export const searchYouTubeAuthorized = async (
  query: string,
  accessToken: string
): Promise<YTSearchResult[]> => {
  const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
    headers: authHeaders(accessToken),
    params: {
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: 15,
    },
  });

  return (response.data.items ?? []).map((item: any) => ({
    videoId: item?.id?.videoId ?? '',
    title: item?.snippet?.title ?? '',
    channel: item?.snippet?.channelTitle ?? '',
    thumbnail:
      item?.snippet?.thumbnails?.high?.url ?? item?.snippet?.thumbnails?.default?.url ?? '',
  }));
};
