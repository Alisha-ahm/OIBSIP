/**
 * Seed script — populates the database with:
 *  - A default admin account
 *  - Pizza catalog (for the user dashboard)
 *  - Inventory items: 5 bases, 5 sauces, cheeses, vegetables
 *
 * Run with: npm run seed  (from backend/ directory)
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Pizza = require('../models/Pizza');
const Inventory = require('../models/Inventory');

const seed = async () => {
  await connectDB();

  console.log('🌱 Seeding database...');

  // ----- Admin account -----
  const adminEmail = 'admin@pizzadelivery.com';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash('Admin@123', salt);
    await User.create({
      name: 'Super Admin',
      email: adminEmail,
      password: hashedPassword,
      role: 'admin',
      isVerified: true,
    });
    console.log(`✅ Admin created — email: ${adminEmail} / password: Admin@123`);
  } else {
    console.log('ℹ️  Admin account already exists, skipping.');
  }

  // ----- Inventory: Bases (at least 5) -----
  const bases = [
    { name: 'Classic', price: 0, quantity: 100, threshold: 20 },
    { name: 'Thin Crust', price: 20, quantity: 100, threshold: 20 },
    { name: 'Cheese Burst', price: 60, quantity: 15, threshold: 20 }, // intentionally low for demo
    { name: 'Whole Wheat', price: 30, quantity: 100, threshold: 20 },
    { name: 'Pan', price: 40, quantity: 100, threshold: 20 },
  ];

  // ----- Inventory: Sauces (at least 5) -----
  const sauces = [
    { name: 'Tomato Basil', price: 0, quantity: 100, threshold: 15 },
    { name: 'BBQ', price: 15, quantity: 100, threshold: 15 },
    { name: 'Peri Peri', price: 15, quantity: 100, threshold: 15 },
    { name: 'White Garlic', price: 20, quantity: 100, threshold: 15 },
    { name: 'Pesto', price: 25, quantity: 100, threshold: 15 },
  ];

  // ----- Inventory: Cheeses -----
  const cheeses = [
    { name: 'Mozzarella', price: 0, quantity: 100, threshold: 20 },
    { name: 'Cheddar', price: 20, quantity: 100, threshold: 20 },
    { name: 'Extra Cheese', price: 40, quantity: 100, threshold: 20 },
    { name: 'Vegan Cheese', price: 50, quantity: 100, threshold: 20 },
  ];

  // ----- Inventory: Vegetables (multi-select) -----
  const vegetables = [
    { name: 'Onion', price: 10, quantity: 100, threshold: 15 },
    { name: 'Capsicum', price: 10, quantity: 100, threshold: 15 },
    { name: 'Mushroom', price: 20, quantity: 100, threshold: 15 },
    { name: 'Tomato', price: 10, quantity: 100, threshold: 15 },
    { name: 'Corn', price: 15, quantity: 100, threshold: 15 },
    { name: 'Black Olives', price: 20, quantity: 100, threshold: 15 },
    { name: 'Jalapeno', price: 15, quantity: 100, threshold: 15 },
    { name: 'Paneer', price: 30, quantity: 100, threshold: 15 },
  ];

  const upsertInventory = async (type, list) => {
    for (const item of list) {
      await Inventory.findOneAndUpdate(
        { type, name: item.name },
        { $setOnInsert: { type, ...item } },
        { upsert: true, new: true }
      );
    }
  };

  await upsertInventory('base', bases);
  await upsertInventory('sauce', sauces);
  await upsertInventory('cheese', cheeses);
  await upsertInventory('vegetable', vegetables);
  console.log('✅ Inventory seeded (bases, sauces, cheeses, vegetables).');

  // ----- Pizza catalog -----
  const pizzas = [
    {
      name: 'Margherita Classic',
      description: 'Timeless favorite with fresh mozzarella, tomato basil sauce, and a classic crust.',
      image: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&q=80',
      basePrice: 199,
      category: 'Veg',
      suggestedBase: 'Classic',
    },
    {
      name: 'Farmhouse Veggie',
      description: 'Loaded with onion, capsicum, mushroom, and corn on a cheesy base.',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80',
      basePrice: 249,
      category: 'Veg',
      suggestedBase: 'Pan',
    },
    {
      name: 'Cheese Burst Delight',
      description: 'An oozing molten cheese center wrapped in a cheese burst crust.',
      image: 'https://images.unsplash.com/photo-1548369937-47519962c11a?w=800&q=80',
      basePrice: 299,
      category: 'Veg',
      suggestedBase: 'Cheese Burst',
    },
    {
      name: 'Peri Peri Paneer',
      description: 'Spicy peri peri sauce topped with paneer, jalapeno, and capsicum.',
      image: 'https://images.unsplash.com/photo-1517244683847-7456b63c5969?w=800&q=80',
      basePrice: 279,
      category: 'Veg',
      suggestedBase: 'Thin Crust',
    },
    {
      name: 'Mexican Wave',
      description: 'A fiesta of jalapeno, black olives, corn, and onion with a tangy BBQ base.',
      image: 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?w=800&q=80',
      basePrice: 259,
      category: 'Veg',
      suggestedBase: 'Whole Wheat',
    },
    {
      name: 'Ultimate Cheese Lovers',
      description: 'Four types of cheese piled high for the ultimate cheesy experience.',
      image: 'https://images.unsplash.com/photo-1601924582970-9238bcb495d9?w=800&q=80',
      basePrice: 319,
      category: 'Veg',
      suggestedBase: 'Cheese Burst',
    },
  ];

  for (const pizza of pizzas) {
    await Pizza.findOneAndUpdate(
      { name: pizza.name },
      { $setOnInsert: pizza },
      { upsert: true, new: true }
    );
  }
  console.log(`✅ Pizza catalog seeded (${pizzas.length} pizzas).`);

  console.log('🎉 Seeding complete!');
  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
