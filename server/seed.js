const prisma = require("./db");
const bcrypt = require("bcrypt");

async function main() {
  console.log("Seeding database...");

  // 1. Clean existing records (Optional, but useful for a fresh seed)
  await prisma.payments.deleteMany({});
  await prisma.order_items.deleteMany({});
  await prisma.orders.deleteMany({});
  await prisma.products.deleteMany({});
  await prisma.customers.deleteMany({});
  await prisma.users.deleteMany({});

  // 2. Seed Customers
  await prisma.customers.create({
    data: {
      name: "Arjun",
      phone: "9876543210",
      loyalty_points: 240,
      total_visits: 12,
    },
  });

  await prisma.customers.create({
    data: {
      name: "Sneha",
      phone: "9447123456",
      loyalty_points: 80,
      total_visits: 4,
    },
  });

  await prisma.customers.create({
    data: {
      name: "Rahul",
      phone: "9946887766",
      loyalty_points: 150,
      total_visits: 8,
    },
  });

  console.log("Seeded customers.");

  // 3. Seed Products
  const productsData = [
    // === MANDI (Rice-based dishes) ===
    { name: "Chicken Mandi (QTR)",          category: "Mandi", price: 210,  stock: 100 },
    { name: "Chicken Mandi (HALF)",         category: "Mandi", price: 420,  stock: 100 },
    { name: "Chicken Mandi (FULL)",         category: "Mandi", price: 800,  stock: 100 },

    { name: "Shawaya Chicken Mandhi (QTR)", category: "Mandi", price: 230,  stock: 100 },
    { name: "Shawaya Chicken Mandhi (HALF)",category: "Mandi", price: 450,  stock: 100 },
    { name: "Shawaya Chicken Mandhi (FULL)",category: "Mandi", price: 900,  stock: 100 },

    { name: "Mutton Mandi (QTR)",           category: "Mandi", price: 475,  stock: 100 },
    { name: "Mutton Mandi (HALF)",          category: "Mandi", price: 950,  stock: 100 },
    { name: "Mutton Mandi (FULL)",          category: "Mandi", price: 1900, stock: 100 },

    { name: "Normal Shawaya (QTR)",         category: "Mandi", price: 170,  stock: 100 },
    { name: "Normal Shawaya (HALF)",        category: "Mandi", price: 340,  stock: 100 },
    { name: "Normal Shawaya (FULL)",        category: "Mandi", price: 680,  stock: 100 },

    { name: "Beef Ran Mandi (QTR)",         category: "Mandi", price: 320,  stock: 100 },
    { name: "Beef Ran Mandi (HALF)",        category: "Mandi", price: 630,  stock: 100 },
    { name: "Beef Ran Mandi (FULL)",        category: "Mandi", price: 1250, stock: 100 },

    { name: "Beef Tawa Mandi (QTR)",        category: "Mandi", price: 320,  stock: 100 },
    { name: "Beef Tawa Mandi (HALF)",       category: "Mandi", price: 650,  stock: 100 },
    { name: "Beef Tawa Mandi (FULL)",       category: "Mandi", price: 1250, stock: 100 },

    { name: "Mutton Piece (QTR)",           category: "Mandi", price: 325,  stock: 100 },
    { name: "Mutton Piece (HALF)",          category: "Mandi", price: 650,  stock: 100 },
    { name: "Mutton Piece (FULL)",          category: "Mandi", price: 1300, stock: 100 },

    { name: "Mandi Chicken Piece (QTR)",    category: "Mandi", price: 140,  stock: 100 },
    { name: "Mandi Chicken Piece (HALF)",   category: "Mandi", price: 280,  stock: 100 },
    { name: "Mandi Chicken Piece (FULL)",   category: "Mandi", price: 560,  stock: 100 },

    { name: "Beef Ran Piece (QTR)",         category: "Mandi", price: 230,  stock: 100 },
    { name: "Beef Ran Piece (HALF)",        category: "Mandi", price: 450,  stock: 100 },
    { name: "Beef Ran Piece (FULL)",        category: "Mandi", price: 880,  stock: 100 },

    // === AL FAHAM (Grilled chicken preparations) ===
    { name: "Normal Al Faham (QTR)",        category: "Al Faham", price: 170,  stock: 100 },
    { name: "Normal Al Faham (HALF)",       category: "Al Faham", price: 340,  stock: 100 },
    { name: "Normal Al Faham (FULL)",       category: "Al Faham", price: 680,  stock: 100 },

    { name: "Peri Peri Al Faham (QTR)",     category: "Al Faham", price: 260,  stock: 100 },
    { name: "Peri Peri Al Faham (HALF)",    category: "Al Faham", price: 500,  stock: 100 },
    { name: "Peri Peri Al Faham (FULL)",    category: "Al Faham", price: 1000, stock: 100 },

    { name: "Al Faham Mandi (QTR)",         category: "Al Faham", price: 240,  stock: 100 },
    { name: "Al Faham Mandi (HALF)",        category: "Al Faham", price: 460,  stock: 100 },
    { name: "Al Faham Mandi (FULL)",        category: "Al Faham", price: 920,  stock: 100 },

    { name: "Pepper Al Faham (QTR)",        category: "Al Faham", price: 190,  stock: 100 },
    { name: "Pepper Al Faham (HALF)",       category: "Al Faham", price: 380,  stock: 100 },
    { name: "Pepper Al Faham (FULL)",       category: "Al Faham", price: 760,  stock: 100 },

    { name: "Pepper Al Faham Mandi (QTR)",  category: "Al Faham", price: 250,  stock: 100 },
    { name: "Pepper Al Faham Mandi (HALF)", category: "Al Faham", price: 490,  stock: 100 },
    { name: "Pepper Al Faham Mandi (FULL)", category: "Al Faham", price: 980,  stock: 100 },

    { name: "Honey Al Faham (QTR)",         category: "Al Faham", price: 190,  stock: 100 },
    { name: "Honey Al Faham (HALF)",        category: "Al Faham", price: 380,  stock: 100 },
    { name: "Honey Al Faham (FULL)",        category: "Al Faham", price: 760,  stock: 100 },

    { name: "Honey Al Faham Mandi (QTR)",   category: "Al Faham", price: 260,  stock: 100 },
    { name: "Honey Al Faham Mandi (HALF)",  category: "Al Faham", price: 520,  stock: 100 },
    { name: "Honey Al Faham Mandi (FULL)",  category: "Al Faham", price: 1020, stock: 100 },

    { name: "Cheese Al Faham (QTR)",        category: "Al Faham", price: 180,  stock: 100 },
    { name: "Cheese Al Faham (HALF)",       category: "Al Faham", price: 350,  stock: 100 },
    { name: "Cheese Al Faham (FULL)",       category: "Al Faham", price: 700,  stock: 100 },

    { name: "Kanthari Al Faham (QTR)",      category: "Al Faham", price: 190,  stock: 100 },
    { name: "Kanthari Al Faham (HALF)",     category: "Al Faham", price: 380,  stock: 100 },
    { name: "Kanthari Al Faham (FULL)",     category: "Al Faham", price: 760,  stock: 100 },

    // === OTHER MANDI ITEMS ===
    { name: "Fish Mandi (Half)", category: "Other Mandi Items", price: 660, stock: 100 },
    { name: "Fish Mandi (Full)", category: "Other Mandi Items", price: 1300, stock: 100 },
    { name: "Mutton Full Mandi", category: "Other Mandi Items", price: 14000, stock: 100 },
    { name: "Mandi Rice (QTR)", category: "Other Mandi Items", price: 140, stock: 100 },
    { name: "Mandi Rice (HALF)", category: "Other Mandi Items", price: 280, stock: 100 },
    { name: "Mandi Rice (FULL)", category: "Other Mandi Items", price: 560, stock: 100 },
    { name: "Beef Tawa Piece (QTR)", category: "Other Mandi Items", price: 230, stock: 100 },
    { name: "Beef Tawa Piece (HALF)", category: "Other Mandi Items", price: 450, stock: 100 },
    { name: "Beef Tawa Piece (FULL)", category: "Other Mandi Items", price: 880, stock: 100 },
    { name: "Mutton Mathooth (QTR)", category: "Other Mandi Items", price: 525, stock: 100 },
    { name: "Mutton Mathooth (HALF)", category: "Other Mandi Items", price: 1050, stock: 100 },
    { name: "Mutton Mathooth (FULL)", category: "Other Mandi Items", price: 2100, stock: 100 },
    { name: "Beef Rice (QTR)", category: "Other Mandi Items", price: 150, stock: 100 },
    { name: "Beef Rice (HALF)", category: "Other Mandi Items", price: 300, stock: 100 },
    { name: "Beef Rice (FULL)", category: "Other Mandi Items", price: 600, stock: 100 },
    { name: "Mutton Head (Half)", category: "Other Mandi Items", price: 650, stock: 100 },
    { name: "Mutton Head (Full)", category: "Other Mandi Items", price: 950, stock: 100 },
    { name: "Chicken Mathooth (QTR)", category: "Other Mandi Items", price: 250, stock: 100 },
    { name: "Chicken Mathooth (HALF)", category: "Other Mandi Items", price: 500, stock: 100 },
    { name: "Chicken Mathooth (FULL)", category: "Other Mandi Items", price: 950, stock: 100 },
    { name: "Beef Mathooth (QTR)", category: "Other Mandi Items", price: 375, stock: 100 },
    { name: "Beef Mathooth (HALF)", category: "Other Mandi Items", price: 750, stock: 100 },
    { name: "Beef Mathooth (FULL)", category: "Other Mandi Items", price: 1500, stock: 100 },
    { name: "Jallikattu Chicken Mandhi (QTR)", category: "Other Mandi Items", price: 210, stock: 100 },
    { name: "Jallikattu Chicken Mandhi (HALF)", category: "Other Mandi Items", price: 420, stock: 100 },
    { name: "Jallikattu Chicken Mandhi (FULL)", category: "Other Mandi Items", price: 840, stock: 100 },
    { name: "Honey Chilli Alfaham (QTR)", category: "Other Mandi Items", price: 260, stock: 100 },
    { name: "Honey Chilli Alfaham (HALF)", category: "Other Mandi Items", price: 520, stock: 100 },
    { name: "Honey Chilli Alfaham (FULL)", category: "Other Mandi Items", price: 1020, stock: 100 },
    { name: "Chukk Coffee", category: "Other Mandi Items", price: 15, stock: 100 },
    { name: "Kuboos", category: "Other Mandi Items", price: 10, stock: 100 },
    { name: "Mayoness", category: "Other Mandi Items", price: 20, stock: 100 },
    { name: "Parcel", category: "Other Mandi Items", price: 10, stock: 100 },
    { name: "Water", category: "Other Mandi Items", price: 20, stock: 100 },
    { name: "Soda", category: "Other Mandi Items", price: 10, stock: 100 },
    { name: "Pepsi (Small)", category: "Other Mandi Items", price: 20, stock: 100 },
    { name: "Pepsi (Medium)", category: "Other Mandi Items", price: 50, stock: 100 },
    { name: "Pepsi (Large)", category: "Other Mandi Items", price: 100, stock: 100 },

    // === FALOODA ===
    { name: "Royal Falooda", category: "Falooda", price: 140, stock: 100 },
    { name: "Watermelon Delight", category: "Falooda", price: 100, stock: 100 },
    { name: "Fruit Salad", category: "Falooda", price: 120, stock: 100 },
    { name: "Normal Falooda", category: "Falooda", price: 120, stock: 100 },
    { name: "Arabic Falooda", category: "Falooda", price: 190, stock: 100 },
    { name: "Cityzen Falooda", category: "Falooda", price: 150, stock: 100 },

    // === ICE CREAM SCOOP ===
    { name: "Vanilla", category: "Ice Cream Scoop", price: 60, stock: 100 },
    { name: "Chocolate", category: "Ice Cream Scoop", price: 50, stock: 100 },
    { name: "Strawberry", category: "Ice Cream Scoop", price: 60, stock: 100 },
    { name: "Mango", category: "Ice Cream Scoop", price: 70, stock: 100 },
    { name: "Butterscotch", category: "Ice Cream Scoop", price: 60, stock: 100 },

    // === JUICE & DRINKS ===
    { name: "Grape Soda", category: "Juice & Drinks", price: 40, stock: 100 },
    { name: "Lemon Soda", category: "Juice & Drinks", price: 25, stock: 100 },
    { name: "Fresh Lime", category: "Juice & Drinks", price: 30, stock: 100 },
    { name: "Flavored Lime", category: "Juice & Drinks", price: 35, stock: 100 },
    { name: "Grape Juice", category: "Juice & Drinks", price: 60, stock: 100 },
    { name: "Carrot Juice", category: "Juice & Drinks", price: 70, stock: 100 },
    { name: "Muzambi Juice", category: "Juice & Drinks", price: 80, stock: 100 },
    { name: "Shamam Juice", category: "Juice & Drinks", price: 60, stock: 100 },
    { name: "Watermelon Juice", category: "Juice & Drinks", price: 50, stock: 100 },
    { name: "Pineapple Juice", category: "Juice & Drinks", price: 70, stock: 100 },
    { name: "Anar Juice", category: "Juice & Drinks", price: 80, stock: 100 },
    { name: "Apple Juice", category: "Juice & Drinks", price: 80, stock: 100 },
    { name: "Grape Pulp", category: "Juice & Drinks", price: 60, stock: 100 },
    { name: "Goli Soda", category: "Juice & Drinks", price: 20, stock: 100 },
    { name: "Apple Soda", category: "Juice & Drinks", price: 12, stock: 100 },
    { name: "Butter Shake", category: "Juice & Drinks", price: 90, stock: 100 },
    { name: "Cocktail Juice", category: "Juice & Drinks", price: 60, stock: 100 },
    { name: "Orange Juice", category: "Juice & Drinks", price: 80, stock: 100 },
    { name: "Water (Juice & Drinks)", category: "Juice & Drinks", price: 20, stock: 100 },
    { name: "Soda (Juice & Drinks)", category: "Juice & Drinks", price: 10, stock: 100 },
    { name: "Aines Milk Shake", category: "Juice & Drinks", price: 99, stock: 100 },
    { name: "Pepsi (Small, Juice & Drinks)", category: "Juice & Drinks", price: 20, stock: 100 },
    { name: "Pepsi (Medium, Juice & Drinks)", category: "Juice & Drinks", price: 50, stock: 100 },
    { name: "Pepsi (Large, Juice & Drinks)", category: "Juice & Drinks", price: 100, stock: 100 },
    { name: "Fresh Juice", category: "Juice & Drinks", price: 80, stock: 100 },
    { name: "Pulpy Grape (Small)", category: "Juice & Drinks", price: 50, stock: 100 },
    { name: "Pulpy Grape (Large)", category: "Juice & Drinks", price: 100, stock: 100 },
    { name: "Cocktail Take Off", category: "Juice & Drinks", price: 100, stock: 100 },
    { name: "Peanut Butter Shake", category: "Juice & Drinks", price: 100, stock: 100 },
    { name: "Mint Lime", category: "Juice & Drinks", price: 30, stock: 100 },
  ];

  for (const item of productsData) {
    await prisma.products.create({
      data: item,
    });
  }

  console.log("Seeded products.");

  // 4. Seed Users
  await prisma.users.create({
    data: {
      name: "Admin User",
      email: "admin@mandhi.com",
      password: bcrypt.hashSync("admin123", 10),
      role: "admin",
    },
  });

  await prisma.users.create({
    data: {
      name: "Worker User",
      email: "worker@mandhi.com",
      password: bcrypt.hashSync("worker123", 10),
      role: "worker",
    },
  });

  console.log("Seeded users.");
  console.log("Database seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
