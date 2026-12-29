import { describe, expect, it } from 'vitest';
import { backwards, NOT_PAINT, NOT_WHEEL, ordersOf, partOf, scaleFor, WHEEL } from '../src/traffic/names';

describe('names in a model', () => {
  it('say what a material is', () => {
    for (const [name, part] of [['car_paint', 'paint'], ['Body_Paint.001', 'paint'], ['Glass_Tinted', 'glass'], ['windshield', 'glass'], ['kinh_truoc', 'glass'], ['Headlight', 'head'], ['den_pha', 'head'], ['TailLight_L', 'tail'], ['brake_light', 'tail'], ['cloth', 'cloth'], ['Material.003', 'plain'], ['', 'plain']]) expect([name, partOf(name)]).toEqual([name, part]);
  });
  it('do not take trim for the bodywork, but do take metallic paint', () => { for (const n of ['Carbon | twill', 'metal', 'Black_plastic', 'Alcantara', 'Titanium']) expect([n, NOT_PAINT.test(n)]).toEqual([n, true]); for (const n of ['Vanadium grey | metallic', 'Red', 'Material.001']) expect([n, NOT_PAINT.test(n)]).toEqual([n, false]); });
  it('tell front from back by the lamps', () => { expect(backwards(-2, 2, 4.5)).toBe(true); expect(backwards(2, -2, 4.5)).toBe(false); expect(backwards(null, 2.1, 4.5)).toBe(true); expect(backwards(null, -2.1, 4.5)).toBe(false); expect(backwards(-0.1, 0.1, 4.5)).toBe(false); expect(backwards(null, null, 4.5)).toBe(false); });
  it('say what is a wheel', () => {
    for (const n of ['Wheel_FL', 'tire.001', 'Rear Tyre', 'banh_xe', 'rim_2']) expect([n, WHEEL.test(n) && !NOT_WHEEL.test(n)]).toEqual([n, true]);
    for (const n of ['SteeringWheel', 'wheel_arch', 'trim', 'primary', 'Body']) expect([n, WHEEL.test(n) && !NOT_WHEEL.test(n)]).toEqual([n, false]);
  });
});

describe('file names', () => {
  it('carry orders, with or without Vietnamese marks', () => {
    expect(ordersOf('taxi quay180 giữ màu.glb')).toEqual({ quarterTurns: 2, keepColour: true, likely: null, length: 4.5 });
    expect(ordersOf('Xe Máy - quay_90.glb')).toMatchObject({ quarterTurns: 1, likely: 'bike' }); expect(ordersOf('xe-tai.glb')).toMatchObject({ quarterTurns: null, likely: 'car', length: 9 });
    expect(ordersOf('vios.glb')).toEqual({ quarterTurns: null, keepColour: false, likely: null, length: 4.5 }); expect(ordersOf('x quay0.glb').quarterTurns).toBe(0);
  });
  it('help to find the size', () => {
    const car = ordersOf('vios.glb'), bus = ordersOf('xe-buyt.glb'), bike = ordersOf('xe-may.glb');
    expect(scaleFor(4.4, 1.5, car)).toBe(1); expect(scaleFor(440, 150, car)).toBe(0.01); expect(2 * scaleFor(2, 0.7, car)).toBeCloseTo(4.5); expect(30 * scaleFor(30, 10, car)).toBeCloseTo(4.5);
    expect(11 * scaleFor(11, 3.2, bus)).toBe(11); expect(4 * scaleFor(4, 1.2, bus)).toBeCloseTo(9); expect(scaleFor(1.9, 1.7, bike)).toBe(1); expect(6 * scaleFor(6, 4, bike)).toBeCloseTo(1.9);
  });
});
