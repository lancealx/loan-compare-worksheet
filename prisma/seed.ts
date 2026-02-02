/**
 * Prisma seed script - populates the database with sample data for development.
 * Run with: npx prisma db seed
 */

import * as path from 'node:path';
import * as fs from 'node:fs';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { PrismaClient } from '../src/generated/prisma/client.js';

// Prisma runs from project root, so use cwd
const projectRoot = process.cwd();

// Manually read .env since dotenv has issues with tsx
const envPath = path.join(projectRoot, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const match = line.match(/^([^=]+)=["']?(.*)["']?$/);
    if (match) {
      process.env[match[1]] = match[2].replace(/["']$/, '');
    }
  }
}

// Resolve database path relative to project root
const dbUrl = process.env.DATABASE_URL ?? 'file:./prisma/dev.db';
const resolvedUrl = dbUrl.startsWith('file:./')
  ? `file:${path.join(projectRoot, dbUrl.slice(7))}`
  : dbUrl;

console.log('Using database URL:', resolvedUrl);

// Create Prisma adapter (pass config, not client)
const adapter = new PrismaLibSql({ url: resolvedUrl });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // Create a sample Loan Officer
  const loProfile = await prisma.lOProfile.upsert({
    where: { email: 'john.smith@example.com' },
    update: {},
    create: {
      email: 'john.smith@example.com',
      name: 'John Smith',
      phone: '555-123-4567',
      website: 'https://johnsmithmortgage.com',
      nmls: '123456',
      officeAddress: '123 Main Street, Suite 100, Anytown, ST 12345',
      photoUrl: null,
    },
  });

  console.log(`Created LO Profile: ${loProfile.name} (${loProfile.id})`);

  // Create sample quotes
  const quoteA = await prisma.quote.create({
    data: {
      name: 'Quote A',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.065,
      apr: 0.0675,
      salesPrice: 450000,
      downPayment: 90000,
      loanAmount: 360000,
      overrideLoanAmount: false,
      pointsPct: 0,
      buydown: 'none',
      hoaMonthly: 250,
      sellerConcessions: 5000,
      fees: {
        create: [
          { label: 'Origination Fee', amount: 100000, category: 'closingCosts', sortOrder: 0 },
          { label: 'Appraisal Fee', amount: 55000, category: 'closingCosts', sortOrder: 1 },
          { label: 'Credit Report', amount: 5000, category: 'closingCosts', sortOrder: 2 },
          { label: 'Title Insurance', amount: 150000, category: 'closingCosts', sortOrder: 3 },
          { label: 'Homeowners Insurance (12 mo)', amount: 180000, category: 'prepaids', sortOrder: 4 },
          { label: 'Property Taxes (6 mo)', amount: 225000, category: 'prepaids', sortOrder: 5 },
        ],
      },
    },
  });

  const quoteB = await prisma.quote.create({
    data: {
      name: 'Quote B',
      transactionType: 'purchase',
      program: 'conventional',
      termYears: 30,
      fixed: true,
      rate: 0.0625,
      apr: 0.0675,
      salesPrice: 450000,
      downPayment: 90000,
      loanAmount: 360000,
      overrideLoanAmount: false,
      pointsPct: 0.01,
      buydown: '2-1',
      hoaMonthly: 250,
      sellerConcessions: 8000,
      fees: {
        create: [
          { label: 'Origination Fee', amount: 100000, category: 'closingCosts', sortOrder: 0 },
          { label: 'Appraisal Fee', amount: 55000, category: 'closingCosts', sortOrder: 1 },
          { label: 'Credit Report', amount: 5000, category: 'closingCosts', sortOrder: 2 },
          { label: 'Title Insurance', amount: 150000, category: 'closingCosts', sortOrder: 3 },
          { label: 'Points (1%)', amount: 360000, category: 'closingCosts', sortOrder: 4 },
          { label: 'Homeowners Insurance (12 mo)', amount: 180000, category: 'prepaids', sortOrder: 5 },
          { label: 'Property Taxes (6 mo)', amount: 225000, category: 'prepaids', sortOrder: 6 },
        ],
      },
    },
  });

  console.log(`Created Quote A: ${quoteA.id}`);
  console.log(`Created Quote B: ${quoteB.id}`);

  // Create a sample scenario
  const scenario = await prisma.scenario.create({
    data: {
      title: 'Smith Family Home Purchase',
      createdById: loProfile.id,
      customerEmail: 'customer@example.com',
      quoteAId: quoteA.id,
      quoteBId: quoteB.id,
    },
  });

  console.log(`Created Scenario: ${scenario.title} (${scenario.id})`);

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
