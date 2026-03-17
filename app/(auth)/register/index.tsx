import { colors } from '@/assets/colors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from 'expo-router';
import { View, Text, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { AuthSchema, AuthTypes } from '@/schemas/auth.schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner-native';
import { useState } from 'react';
import { googleOAuthLogin, registerWithPassword } from '@/api/auth.controller';
import { Feather } from '@expo/vector-icons';

const Register = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState<boolean>(false);

  const {
    formState: { errors },
    handleSubmit,
    control,
  } = useForm<AuthTypes>({
    resolver: zodResolver(AuthSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: AuthTypes) => {
    try {
      setIsLoading(true);
      await registerWithPassword(data);
      toast.success('user registred successfully✨');
      router.push('/login');
    } catch (error) {
      toast.error('invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);
      await googleOAuthLogin();
      toast.success('Google sign-in successful ✨');
      router.push('/tabs/home');
    } catch (error) {
      toast.error('Google sign-in failed. Please try again.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ backgroundColor: colors.background, height: '100%' }}>
      <View className="p-5">
        <Link href="/">
          <Feather name="arrow-left" size={20} />
        </Link>

        <View className="flex items-center">
          <Image source={require('@/assets/images/logo.png')} style={{ width: 100, height: 100 }} />
        </View>

        <View>
          <Text className="text-center" style={{ fontFamily: 'readexBold', fontSize: 25 }}>
            Just want to listen
          </Text>
          <Text className="text-center" style={{ fontFamily: 'readexLight', fontSize: 10 }}>
            Welcome to our platform! Listen to YouTube videos as audio only, and enjoy them in the
            background while you do other things. Your favorite content, uninterrupted.
          </Text>
        </View>

        <View className="mt-5">
          <Text style={{ fontFamily: 'readexRegular', fontSize: 13 }}>Email</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  placeholder="example@gmail.com"
                  style={{ fontFamily: 'readexExtraLight' }}
                  keyboardType="email-address"
                  value={value}
                  onChangeText={onChange}
                />
                {errors.email && (
                  <Text
                    style={{
                      fontFamily: 'readexExtraLight',
                      fontSize: 12,
                      color: colors.secondary,
                    }}
                    className="capitalize">
                    {errors.email.message}
                  </Text>
                )}
              </>
            )}
          />
        </View>

        <View className="mt-2">
          <Text style={{ fontFamily: 'readexRegular', fontSize: 13 }}>Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  placeholder="*******"
                  style={{ fontFamily: 'readexExtraLight' }}
                  keyboardType="visible-password"
                  value={value}
                  onChangeText={onChange}
                />
                {errors.password && (
                  <Text
                    style={{
                      fontFamily: 'readexExtraLight',
                      fontSize: 12,
                      color: colors.secondary,
                    }}
                    className="capitalize">
                    {errors.password.message}
                  </Text>
                )}
              </>
            )}
          />
        </View>

        <Button
          style={{ backgroundColor: colors.primary }}
          className="mt-5 rounded-full"
          onPress={handleSubmit(onSubmit)}
          disabled={isLoading}>
          {isLoading ? (
            <Text style={{ fontFamily: 'readexRegular' }} className="text-white">
              Signing up...
            </Text>
          ) : (
            <Text style={{ fontFamily: 'readexRegular' }} className="text-white">
              Sign Up
            </Text>
          )}
        </Button>

        <View className="my-5 flex-row items-center">
          <View className="h-px flex-1 bg-gray-300" />
          <Text className="mx-2" style={{ fontFamily: 'readexLight' }}>
            or
          </Text>
          <View className="h-px flex-1 bg-gray-300" />
        </View>

        <Button
          variant="outline"
          className="jusitify-center w-full flex-row items-center"
          onPress={onGoogleLogin}
          disabled={isGoogleLoading}>
          <Image source={require('@/assets/images/google.png')} style={{ width: 20, height: 20 }} />
          <Text className="w-[60%]" style={{ fontFamily: 'readexRegular' }}>
            {isGoogleLoading ? 'Connecting...' : 'Continue with Google'}
          </Text>
        </Button>
        <Text className="mt-2 text-center" style={{ fontFamily: 'readexExtraLight', fontSize: 10 }}>
          Google will ask permission to view your YouTube data. You can revoke access anytime.
        </Text>

        <View className="mt-4 flex-row items-center justify-center">
          <Text style={{ fontFamily: 'readexLight' }}>Don't have an account? </Text>
          <Link href="/login" className="">
            <Text style={{ fontFamily: 'readexLight' }} className="underline">
              Sign in
            </Text>
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default Register;
