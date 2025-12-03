import { City } from './types';

export const NZ_CITIES: City[] = [
  {
    id: 'akl',
    name: 'Auckland',
    latitude: -36.8485,
    longitude: 174.7633,
  },
  {
    id: 'chc',
    name: 'Christchurch',
    latitude: -43.5321,
    longitude: 172.6362,
  },
  {
    id: 'zqn',
    name: 'Queenstown',
    latitude: -45.0312,
    longitude: 168.6626,
  },
  {
    id: 'wan',
    name: 'Wanaka',
    latitude: -44.7000,
    longitude: 169.1500,
  },
  {
    id: 'tek',
    name: 'Lake Tekapo',
    latitude: -44.0047,
    longitude: 170.4771,
  },
  {
    id: 'oam',
    name: 'Oamaru',
    latitude: -45.0975,
    longitude: 170.9700,
  },
];

export const DEFAULT_CITY = NZ_CITIES[0];