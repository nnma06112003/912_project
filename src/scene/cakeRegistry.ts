import type { ComponentType } from 'react';
import type { CakeStyleId } from '../config/sceneStyles';
import { BirthdayCake as ClassicStrawberryCake } from './BirthdayCake';
import { BirthdayCake as FloralButtercreamCake } from './BirthdayCake_2';
import { BirthdayCake as OceanWhaleCake } from './BirthdayCake_3';
import { BirthdayCake as MidnightWhaleCake } from './BirthdayCake_4';

export interface BirthdayCakeComponentProps {
  litCandles: boolean[];
  blowIntensity: number;
}

export const CAKE_COMPONENTS: Record<CakeStyleId, ComponentType<BirthdayCakeComponentProps>> = {
  'classic-strawberry': ClassicStrawberryCake,
  'floral-buttercream': FloralButtercreamCake,
  'ocean-whale': OceanWhaleCake,
  'midnight-whale': MidnightWhaleCake,
};
