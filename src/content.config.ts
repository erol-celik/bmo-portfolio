import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { makeCassetteSchema, makeCertificateSchema, makeLogbookSchema, makeProfileSchema } from './content/schema';

const cassettes = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/cassettes' }),
  schema: ({ image }) => makeCassetteSchema(image()),
});

const profile = defineCollection({
  loader: file('./src/content/profile/profile.json'),
  schema: ({ image }) => makeProfileSchema(image()),
});

const certificates = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/certificates' }),
  schema: ({ image }) => makeCertificateSchema(image()),
});

const logbook = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/logbook' }),
  schema: ({ image }) => makeLogbookSchema(image()),
});

export const collections = { cassettes, profile, certificates, logbook };
