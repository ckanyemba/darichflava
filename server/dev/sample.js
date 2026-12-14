// PLACEHOLDER menu and stops. Replace these in the kitchen dashboard before launch.
import { MenuItem, Stop } from '../src/models.js';

const menu = [
  ['Mains', 'Flava kota', 'Quarter loaf, slap chips, russian, polony, cheese, atchar', 6500],
  ['Mains', 'Boerewors roll', 'Flame-grilled wors, tomato and onion smoor, mustard', 5500],
  ['Mains', 'Pap and chuck', 'Braaied beef chuck, stiff pap, chakalaka', 9500],
  ['Mains', 'Quarter chicken plate', 'Flame-grilled chicken, pap or chips, slaw', 8500],
  ['Sides', 'Slap chips', 'Salt, vinegar, plenty of both', 3000],
  ['Sides', 'Chakalaka', 'Spicy bean and carrot relish', 2000],
  ['Drinks', 'Ginger beer', 'Cold, 500 ml', 2500],
  ['Drinks', 'Still water', '500 ml', 1500],
];

export async function seedMenu() {
  if (await MenuItem.countDocuments()) return false;
  await MenuItem.insertMany(menu.map(([category, name, description, priceCents]) => ({ category, name, description, priceCents })));
  return true;
}

export async function seedStops() {
  const at = (days, hour) => {
    const day = new Date(Date.now() + days * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
    return new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+02:00`);
  };
  await Stop.insertMany([
    { title: 'Sample lunch stop', location: 'Braamfontein', startsAt: at(1, 11), endsAt: at(1, 15) },
    { title: 'Sample weekend market', location: 'Maboneng', startsAt: at(5, 10), endsAt: at(5, 18) },
    { title: 'Sample evening function', location: 'Vilakazi Street, Soweto', startsAt: at(8, 16), endsAt: at(8, 22) },
  ]);
}
