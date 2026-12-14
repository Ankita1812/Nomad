import PublicProfileClient from './PublicProfileClient';

export function generateStaticParams() {
  return [{ username: 'nomad' }];
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return <PublicProfileClient params={params} />;
}
