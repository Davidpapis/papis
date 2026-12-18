import type { APIRoute } from 'astro';
import {
  buildKnowledgeBlock,
  buildSystemInstruction,
  getKnowledgeEntries,
} from '../../lib/knowledge';

export const prerender = false;

export const GET: APIRoute = async () => {
  const entries = getKnowledgeEntries();
  const knowledgeBlock = buildKnowledgeBlock();

  return new Response(
    JSON.stringify({
      brand: 'papis.app',
      entries,
      knowledgeBlock,
      systemInstruction: buildSystemInstruction('es'),
      systemInstructionEn: buildSystemInstruction('en'),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
};
