import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export const useUser = () => {
  return useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      return data.user;
    },
    staleTime: Infinity,
  });
};

export const useAuthSession = () => {
  return useQuery({
    queryKey: ['authSession'],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      return data.session ?? null;
    },
    staleTime: 60_000,
  });
};

export const useGoogleAccessToken = () => {
  const sessionQuery = useAuthSession();

  const session = sessionQuery.data as
    | (typeof sessionQuery.data & {
        provider_token?: string;
        provider_refresh_token?: string;
      })
    | null;

  return {
    ...sessionQuery,
    data: {
      accessToken: session?.provider_token ?? null,
      refreshToken: session?.provider_refresh_token ?? null,
      expiresAt: session?.expires_at ?? null,
      session,
    },
  };
};
