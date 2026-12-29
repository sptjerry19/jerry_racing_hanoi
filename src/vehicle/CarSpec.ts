import cars from '../config/cars.json';

export type CarId = 'porsche' | 'lamborghini';
/** Tuning of one car, from src/config/cars.json. SI units; axles are metres from the centre of mass. */
export type CarSpec = typeof cars.porsche;
export const CARS: Record<CarId, CarSpec> = { porsche: cars.porsche, lamborghini: cars.lamborghini };
export const CAR_IDS = Object.keys(CARS) as CarId[];
