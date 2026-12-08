import type { ComponentType } from 'react';
import type { CakeStyleId } from '../config/sceneStyles';
import { BirthdayCake as FloralButtercreamCake } from './BirthdayCake_2';
import { BirthdayCake as MidnightWhaleCake } from './BirthdayCake_4';

export interface BirthdayCakeComponentProps {
  litCandles: boolean[];
  blowIntensity: number;
  mobile?: boolean;
}

export const CAKE_COMPONENTS: Record<CakeStyleId, ComponentType<BirthdayCakeComponentProps>> = {
  'floral-buttercream': FloralButtercreamCake,
  'midnight-whale': MidnightWhaleCake,
};
