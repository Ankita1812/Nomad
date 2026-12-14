import OAuthProviderClient from './OAuthProviderClient';

export function generateStaticParams() {
  return [{ provider: 'google' }, { provider: 'apple' }];
}

export default function OAuthProviderPage() {
  return <OAuthProviderClient />;
}
