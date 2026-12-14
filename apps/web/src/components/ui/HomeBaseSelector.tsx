'use client';

import React from 'react';
import type { City } from '@nomad/core';
import { CountryCitySelector } from './CountryCitySelector';

interface HomeBaseSelectorProps {
  selectedCityId?: string;
  selectedCityName?: string;
  onSelectCity: (city: City) => void;
  label?: string;
}

export function HomeBaseSelector({
  selectedCityId,
  selectedCityName,
  onSelectCity,
  label = 'Home Base',
}: HomeBaseSelectorProps) {
  return (
    <CountryCitySelector
      label={label}
      selectedCityId={selectedCityId}
      selectedCityName={selectedCityName}
      onSelectCity={onSelectCity}
      showStepNumbers={false}
    />
  );
}
