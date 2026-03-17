import { supabase } from '@/lib/supabase';
import { AuthTypes } from '@/schemas/auth.schema';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

WebBrowser.maybeCompleteAuthSession();

export const loginWithPassword = async (data: AuthTypes) => {
  try {
    const { email, password } = data;
    const { error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (loginError) throw loginError;
  } catch (error) {
    throw error;
  }
};

export const registerWithPassword = async (data: AuthTypes) => {
  try {
    const { email, password } = data;
    const { error: registerError } = await supabase.auth.signUp({
      email,
      password,
    });
    if (registerError) throw registerError;
  } catch (error) {
    throw error;
  }
};

export const logout = async () => {
  try {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) throw logoutError;
  } catch (error) {
    throw error;
  }
};

const parseParamsFromUrl = (url: string) => {
  const [baseAndQuery, fragment = ''] = url.split('#');
  const queryString = baseAndQuery.split('?')[1] ?? '';

  const queryParams = new URLSearchParams(queryString);
  const hashParams = new URLSearchParams(fragment);

  return {
    accessToken: hashParams.get('access_token') ?? queryParams.get('access_token'),
    refreshToken: hashParams.get('refresh_token') ?? queryParams.get('refresh_token'),
    code: queryParams.get('code') ?? hashParams.get('code'),
  };
};

export const googleOAuthLogin = async () => {
  const redirectTo = Linking.createURL('/tabs/home');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      scopes: 'openid email profile https://www.googleapis.com/auth/youtube.readonly',
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
      },
    },
  });

  if (error) throw error;
  if (!data?.url) throw new Error('Google OAuth URL was not returned.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type !== 'success' || !result.url) {
    throw new Error('Google sign-in was cancelled or interrupted.');
  }

  const { accessToken, refreshToken, code } = parseParamsFromUrl(result.url);

  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return;
  }

  if (accessToken && refreshToken) {
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (sessionError) throw sessionError;
    return;
  }

  throw new Error('OAuth callback did not contain a usable session payload.');
};
