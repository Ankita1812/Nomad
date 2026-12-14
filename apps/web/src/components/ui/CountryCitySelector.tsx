'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CITIES_REFERENCE,
  COUNTRIES_REFERENCE,
  getCitiesByCountry,
  type City,
} from '@nomad/core';

export interface CitySelectionValue {
  cityId: string;
  customPlace?: { name: string; countryIso2: string };
}

interface CountryCitySelectorProps {
  label: string;
  selectedCityId?: string;
  selectedCityName?: string;
  onSelectCity: (city: City) => void;
  allowCustomCity?: boolean;
  customCityName?: string;
  onChangeCustomCity?: (val: CitySelectionValue) => void;
  showIata?: boolean;
  columnsClassName?: string;
  showStepNumbers?: boolean;
}

export function CountryCitySelector({
  label,
  selectedCityId,
  selectedCityName,
  onSelectCity,
  allowCustomCity = false,
  customCityName = '',
  onChangeCustomCity,
  showIata = false,
  columnsClassName = 'grid gap-2.5 sm:grid-cols-2',
  showStepNumbers = true,
}: CountryCitySelectorProps) {
  const countriesWithCities = useMemo(() => {
    const isoSet = new Set(CITIES_REFERENCE.map((c) => c.countryIso2.toUpperCase()));
    return COUNTRIES_REFERENCE.filter((country) =>
      isoSet.has(country.iso2.toUpperCase())
    ).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const resolvedCity = useMemo(() => {
    if (selectedCityId && selectedCityId !== '__custom__') {
      const byId = CITIES_REFERENCE.find((c) => c.id === selectedCityId);
      if (byId) return byId;
    }
    if (selectedCityName) {
      const byName = CITIES_REFERENCE.find(
        (c) => c.name.toLowerCase() === selectedCityName.toLowerCase()
      );
      if (byName) return byName;
    }
    return CITIES_REFERENCE.find((c) => c.name === 'London') ?? CITIES_REFERENCE[0];
  }, [selectedCityId, selectedCityName]);

  const [countryIso2, setCountryIso2] = useState(
    resolvedCity?.countryIso2 ?? countriesWithCities[0]?.iso2 ?? 'GB'
  );
  const [isCustomMode, setIsCustomMode] = useState(selectedCityId === '__custom__');
  const [draftCustomName, setDraftCustomName] = useState(customCityName);

  useEffect(() => {
    if (selectedCityId === '__custom__') {
      setIsCustomMode(true);
      return;
    }
    setIsCustomMode(false);
    if (resolvedCity && resolvedCity.countryIso2 !== countryIso2) {
      setCountryIso2(resolvedCity.countryIso2);
    }
    // Sync only when external city changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCityId, resolvedCity?.id]);

  const countryCities = useMemo(() => getCitiesByCountry(countryIso2), [countryIso2]);

  const handleCountryChange = (nextIso: string) => {
    setCountryIso2(nextIso);
    const list = getCitiesByCountry(nextIso);
    if (isCustomMode && onChangeCustomCity) {
      onChangeCustomCity({
        cityId: '__custom__',
        customPlace: { name: draftCustomName, countryIso2: nextIso },
      });
    } else if (list[0]) {
      setIsCustomMode(false);
      onSelectCity(list[0]);
      onChangeCustomCity?.({ cityId: list[0].id });
    }
  };

  const handleCityChange = (val: string) => {
    if (val === '__custom__') {
      setIsCustomMode(true);
      onChangeCustomCity?.({
        cityId: '__custom__',
        customPlace: { name: draftCustomName, countryIso2 },
      });
      return;
    }
    setIsCustomMode(false);
    const city = countryCities.find((c) => c.id === val);
    if (city) {
      onSelectCity(city);
      onChangeCustomCity?.({ cityId: city.id });
    }
  };

  return (
    <div className="space-y-2 text-xs text-slate-300">
      <span className="block font-medium text-white">{label}</span>
      <div className={columnsClassName}>
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">
            {showStepNumbers ? '1. Select Country' : 'Select Country'}
          </span>
          <select
            aria-label={`${label} Country`}
            value={countryIso2}
            onChange={(e) => handleCountryChange(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
          >
            {countriesWithCities.map((country) => (
              <option key={country.iso2} value={country.iso2}>
                {country.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">
            {showStepNumbers ? '2. Select City' : 'Select City'}
          </span>
          <select
            aria-label={`${label} City`}
            value={isCustomMode ? '__custom__' : resolvedCity?.id ?? countryCities[0]?.id ?? ''}
            onChange={(e) => handleCityChange(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
          >
            {countryCities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.stateProvince && c.stateProvince !== c.name ? ` · ${c.stateProvince}` : ''}
                {showIata && c.iataCode ? ` (${c.iataCode})` : ''}
              </option>
            ))}
            {allowCustomCity && (
              <option value="__custom__">+ Type any other city or town...</option>
            )}
          </select>
        </label>
      </div>

      {allowCustomCity && isCustomMode && (
        <input
          type="text"
          required
          placeholder="Enter city or town name (e.g. Spiti Valley, Hallstatt, Bora Bora)"
          value={draftCustomName}
          onChange={(e) => {
            const val = e.target.value;
            setDraftCustomName(val);
            onChangeCustomCity?.({
              cityId: '__custom__',
              customPlace: { name: val, countryIso2 },
            });
          }}
          className="w-full rounded-xl border border-teal-400/40 bg-[#070d1f] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-400"
        />
      )}
    </div>
  );
}
