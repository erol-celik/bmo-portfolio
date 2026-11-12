import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { makeCassetteSchema, makeProfileSchema } from './content/schema';

const cassettes = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/cassettes' }),
  schema: ({ image }) => makeCassetteSchema(image()),
});

const profile = defineCollection({
  loader: file('./src/content/profile/profile.json'),
  schema: ({ image }) => makeProfileSchema(image()),
});

export const collections = { cassettes, profile };
