import { createElement } from 'react';
import {
  Apple,
  Baby,
  Banana,
  Bath,
  Beef,
  Beer,
  Bus,
  Candy,
  Car,
  Carrot,
  Cat,
  Coffee,
  CookingPot,
  Croissant,
  CupSoda,
  Dog,
  Droplet,
  Droplets,
  Dumbbell,
  Egg,
  Fish,
  Flame,
  Fuel,
  Gift,
  GlassWater,
  Handshake,
  Heater,
  House,
  Lightbulb,
  Milk,
  Package,
  PartyPopper,
  PawPrint,
  Pill,
  Pizza,
  Receipt,
  Recycle,
  Refrigerator,
  Salad,
  ScrollText,
  Shirt,
  ShoppingBasket,
  ShowerHead,
  Smartphone,
  Snowflake,
  Sparkles,
  SprayCan,
  Sprout,
  Tv,
  Utensils,
  WashingMachine,
  Wheat,
  Wifi,
  Wine,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/**
 * Iconos de secciones y facturas: Lucide (licencia ISC, codigo abierto). Se guarda la clave
 * (`milk`, `receipt`…) y aqui se resuelve al dibujo. Los pisos creados antes guardaban emojis:
 * se traducen con LEGACY_EMOJI, asi nada se ve roto aunque no se hayan vuelto a guardar.
 */
export const ICONS = {
  package: { icon: Package, label: 'Caja' },
  'cooking-pot': { icon: CookingPot, label: 'Despensa' },
  milk: { icon: Milk, label: 'Lácteos' },
  egg: { icon: Egg, label: 'Huevos' },
  carrot: { icon: Carrot, label: 'Verdura' },
  apple: { icon: Apple, label: 'Fruta' },
  banana: { icon: Banana, label: 'Plátano' },
  salad: { icon: Salad, label: 'Ensalada' },
  beef: { icon: Beef, label: 'Carne' },
  fish: { icon: Fish, label: 'Pescado' },
  croissant: { icon: Croissant, label: 'Panadería' },
  wheat: { icon: Wheat, label: 'Cereales' },
  pizza: { icon: Pizza, label: 'Preparados' },
  snowflake: { icon: Snowflake, label: 'Congelados' },
  candy: { icon: Candy, label: 'Dulces' },
  coffee: { icon: Coffee, label: 'Café' },
  'cup-soda': { icon: CupSoda, label: 'Refrescos' },
  'glass-water': { icon: GlassWater, label: 'Agua' },
  wine: { icon: Wine, label: 'Vino' },
  beer: { icon: Beer, label: 'Cerveza' },
  utensils: { icon: Utensils, label: 'Cocina' },
  'spray-can': { icon: SprayCan, label: 'Limpieza' },
  sparkles: { icon: Sparkles, label: 'Brillo' },
  'washing-machine': { icon: WashingMachine, label: 'Colada' },
  shirt: { icon: Shirt, label: 'Ropa' },
  bath: { icon: Bath, label: 'Baño' },
  'shower-head': { icon: ShowerHead, label: 'Ducha' },
  droplets: { icon: Droplets, label: 'Higiene' },
  'scroll-text': { icon: ScrollText, label: 'Papel' },
  pill: { icon: Pill, label: 'Botiquín' },
  baby: { icon: Baby, label: 'Bebé' },
  cat: { icon: Cat, label: 'Gato' },
  dog: { icon: Dog, label: 'Perro' },
  'paw-print': { icon: PawPrint, label: 'Mascotas' },
  sprout: { icon: Sprout, label: 'Plantas' },
  recycle: { icon: Recycle, label: 'Reciclaje' },
  'shopping-basket': { icon: ShoppingBasket, label: 'Cesta' },
  lightbulb: { icon: Lightbulb, label: 'Luz' },
  zap: { icon: Zap, label: 'Electricidad' },
  droplet: { icon: Droplet, label: 'Agua corriente' },
  flame: { icon: Flame, label: 'Gas' },
  heater: { icon: Heater, label: 'Calefacción' },
  wifi: { icon: Wifi, label: 'Internet' },
  smartphone: { icon: Smartphone, label: 'Móvil' },
  tv: { icon: Tv, label: 'Televisión' },
  house: { icon: House, label: 'Casa' },
  refrigerator: { icon: Refrigerator, label: 'Electrodomésticos' },
  wrench: { icon: Wrench, label: 'Arreglos' },
  car: { icon: Car, label: 'Coche' },
  fuel: { icon: Fuel, label: 'Gasolina' },
  bus: { icon: Bus, label: 'Transporte' },
  dumbbell: { icon: Dumbbell, label: 'Deporte' },
  gift: { icon: Gift, label: 'Regalos' },
  'party-popper': { icon: PartyPopper, label: 'Fiestas' },
  receipt: { icon: Receipt, label: 'Ticket' },
  handshake: { icon: Handshake, label: 'Acuerdo' },
} as const satisfies Record<string, { icon: LucideIcon; label: string }>;

export type IconKey = keyof typeof ICONS;
export const ICON_KEYS = Object.keys(ICONS) as IconKey[];

/** Emojis que guardaban las versiones anteriores → su icono equivalente. */
const LEGACY_EMOJI: Record<string, IconKey> = {
  '🥫': 'cooking-pot',
  '🥛': 'milk',
  '🥦': 'carrot',
  '🍎': 'apple',
  '🥩': 'beef',
  '🐟': 'fish',
  '🍞': 'croissant',
  '🧀': 'milk',
  '❄️': 'snowflake',
  '❄': 'snowflake',
  '🍷': 'wine',
  '☕': 'coffee',
  '🧂': 'utensils',
  '🧽': 'spray-can',
  '🧴': 'droplets',
  '🧻': 'scroll-text',
  '🧺': 'washing-machine',
  '🪥': 'bath',
  '💊': 'pill',
  '🐱': 'cat',
  '🐶': 'dog',
  '🌱': 'sprout',
  '💡': 'lightbulb',
  '🚰': 'droplet',
  '🔥': 'flame',
  '🌐': 'wifi',
  '🏠': 'house',
  '🛠️': 'wrench',
  '🛠': 'wrench',
  '🎉': 'party-popper',
  '🚗': 'car',
  '📦': 'package',
  '🧾': 'receipt',
  '🤝': 'handshake',
};

/** Clave valida para un valor guardado (clave nueva, emoji antiguo o algo desconocido). */
export function normalizeIconKey(value: string | null | undefined, fallback: IconKey = 'package') {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (trimmed in ICONS) return trimmed as IconKey;
  return LEGACY_EMOJI[trimmed] ?? fallback;
}

export function iconFor(value: string | null | undefined, fallback: IconKey = 'package') {
  return ICONS[normalizeIconKey(value, fallback)].icon;
}

/** Dibuja el icono guardado; decorativo (el nombre de la seccion siempre acompaña). */
export function AppIcon({
  name,
  fallback,
  className,
  strokeWidth = 1.75,
}: {
  name: string | null | undefined;
  fallback?: IconKey;
  className?: string;
  strokeWidth?: number;
}) {
  // createElement: el componente sale de una tabla estatica, no se crea en cada render.
  return createElement(iconFor(name, fallback), { 'aria-hidden': true, className, strokeWidth });
}
