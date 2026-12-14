import type {
  Destination,
  Journey,
  SocialProfile,
  TravelAchievement,
  TravelCoverage,
  TravelHighlights,
  TravelInsight,
  TravelPersonality,
  TravelStatistics,
  Trip,
} from '@nomad/core';

export interface NomadApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => Promise<string | null> | string | null;
}

export interface UniverseSnapshotResponse {
  statistics: TravelStatistics;
  coverage: TravelCoverage;
  highlights: TravelHighlights;
  personality: TravelPersonality;
  insights: TravelInsight[];
  achievements: TravelAchievement[];
  isDemoActive: boolean;
}

export interface PublicProfileResponse {
  socialProfile: SocialProfile;
  personality: TravelPersonality;
  metrics: {
    countriesVisited?: number;
    citiesVisited?: number;
    totalDistanceKm?: number;
    flightHours?: number;
    continentsExplored?: number;
  };
}

/**
 * Reusable REST client for both Next.js Web and future React Native / Expo apps.
 */
export class NomadApiClient {
  constructor(private readonly config: NomadApiClientConfig) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = await this.config.getAuthToken?.();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${this.config.baseUrl}${path}`, {
      ...init,
      headers,
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`NOMAD API error ${res.status}: ${body}`);
    }
    return (await res.json()) as T;
  }

  getUniverseSnapshot(year?: number): Promise<UniverseSnapshotResponse> {
    const query = year ? `?year=${year}` : '';
    return this.request<UniverseSnapshotResponse>(`/api/v1/universe${query}`);
  }

  createJourney(payload: {
    journeyType: Journey['journeyType'];
    originCityId: string;
    destCityId: string;
    startedAt: string;
    distanceKm?: number;
    durationMinutes?: number;
    tripTitle?: string;
  }): Promise<{ journey: Journey; trip?: Trip; destinations: Destination[] }> {
    return this.request('/api/v1/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getPublicProfile(username: string): Promise<PublicProfileResponse> {
    return this.request<PublicProfileResponse>(`/api/v1/public/${encodeURIComponent(username)}`);
  }
}
