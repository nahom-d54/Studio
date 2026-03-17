import { supabase } from "@/lib/supabase"
import { extractAudioFromYoutube } from "@/api/audio-extractor";

type LinkData = {
  url: string,
  userId: string
}

export const searchLink = async (data: LinkData) => {
  try {
    const { url, userId } = data;

    const { error: addingError } = await supabase
      .from("links")
      .insert({
        url,
        user_id: userId
      });

    if (addingError) {
      throw addingError;
    }

    const extracted = await extractAudioFromYoutube(url);

    return {
      audioUrl: extracted.audioUrl,
      title: extracted.title,
      thumbnail: extracted.thumbnail,
    };

  } catch (error) {
    throw error;
  }
};

export const getLinks = async (userId: string) => {
  try {
    const links = await supabase
      .from('links')
      .select('*')
      .eq('user_id', userId)
    return links;
  } catch (error) {
    throw error
  }
}
