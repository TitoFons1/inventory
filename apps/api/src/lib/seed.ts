import type { SectionColor, SectionKind } from '@piso/shared';

interface SeedSection {
  key: string;
  name: string;
  icon: string;
  color: SectionColor;
  kind: SectionKind;
  items: string[];
}

/** Lo que se precarga al crear un piso «con ejemplos» (docs/01 §5). Todo se puede borrar. */
export const SEED_SECTIONS: SeedSection[] = [
  {
    key: 'despensa',
    name: 'Despensa',
    icon: 'cooking-pot',
    color: 'naranja',
    kind: 'inventory',
    items: [
      'Aceite de oliva',
      'Arroz',
      'Pasta',
      'Tomate frito',
      'Legumbres',
      'Café',
      'Azúcar',
      'Sal',
    ],
  },
  {
    key: 'nevera',
    name: 'Nevera y frescos',
    icon: 'milk',
    color: 'azul',
    kind: 'inventory',
    items: ['Leche', 'Huevos', 'Yogures', 'Fruta', 'Verdura', 'Pan'],
  },
  {
    key: 'limpieza',
    name: 'Limpieza',
    icon: 'spray-can',
    color: 'turquesa',
    kind: 'inventory',
    items: [
      'Lavavajillas',
      'Detergente ropa',
      'Lejía',
      'Friegasuelos',
      'Bolsas de basura',
      'Papel de cocina',
      'Estropajos',
    ],
  },
  {
    key: 'bano',
    name: 'Baño e higiene',
    icon: 'bath',
    color: 'violeta',
    kind: 'inventory',
    items: ['Papel higiénico', 'Gel', 'Champú', 'Pasta de dientes'],
  },
  {
    key: 'facturas',
    name: 'Facturas',
    icon: 'lightbulb',
    color: 'amarillo',
    kind: 'expenses',
    items: [],
  },
  { key: 'otros', name: 'Otros gastos', icon: 'house', color: 'gris', kind: 'expenses', items: [] },
];

/** Sin ejemplos: solo las secciones vacias, para no empezar de cero. */
export const BASIC_SECTIONS = SEED_SECTIONS.map((section) => ({ ...section, items: [] }));

export const SEED_BILLS = [
  { name: 'Luz', icon: 'lightbulb', everyMonths: 1 },
  { name: 'Internet', icon: 'wifi', everyMonths: 1 },
  { name: 'Agua', icon: 'droplet', everyMonths: 3 },
  { name: 'Gas', icon: 'flame', everyMonths: 2 },
];
