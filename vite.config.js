import { defineConfig, loadEnv } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createRoomHandler } from './multiplayer-server.js';
import { roomPath } from './src/multiplayer-protocol.js';

function configure(server) {
  const env = loadEnv(server.config.mode, process.cwd(), ['OPENCODE_', 'OPENAI_']);
  const key = env.OPENCODE_API_KEY || env.OPENAI_API_KEY;
  const endpoint = env.OPENCODE_API_KEY
    ? 'https://opencode.ai/inference/go/systemone/v1/systemone'
    : 'https://api.openai.com/v1/chat/completions';
  server.middlewares.use(roomPath, createRoomHandler());
  let next = 0,
    nextPlan = 0;
  server.middlewares.use('/__rapeya/chat', async (req, res) => {
    function finish(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data ?? null));
    }
    const h = req.headers;
    if (
      req.method !== 'POST' ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h.host) ||
      h.origin !== `http://${h.host}`
    )
      return finish(403);
    if (!key) return finish(503);
    if (
      h['content-type'] !== 'application/json' ||
      !(+h['content-length'] > 0 && +h['content-length'] <= 2048)
    )
      return finish(400);
    let body;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const part of req) raw += part;
      body = JSON.parse(raw);
    } catch {
      return finish(400);
    }
    const roles = ['farmer', 'teacher', 'fisher', 'tailor', 'student', 'vendor'];
    const planning = Array.isArray(body?.villagers);
    const criteria = {
      dance: 'Dance for fun or celebrate',
      wave: 'Greet or say goodbye',
      rest: 'Take a break to regain energy',
      tea: 'Walk to the food stall for tea and a snack',
      shelter: 'Seek cover from the rain',
      continue: 'Continue the current task, especially selling a catch',
    };
    const options = Object.keys(criteria);
    if (planning) {
      if (
        typeof body.raining !== 'boolean' ||
        body.villagers.length < 1 ||
        body.villagers.length > 12 ||
        !body.villagers.every(
          (row) =>
            Array.isArray(row) &&
            row.length === 6 &&
            roles.includes(row[0]) &&
            typeof row[1] === 'string' &&
            /^[a-z]{1,12}$/.test(row[1]) &&
            row.slice(2).every((v) => Number.isInteger(v) && v >= 0 && v <= 10),
        )
      )
        return finish(400);
    } else if (
      !roles.includes(body?.role) ||
      typeof body.message !== 'string' ||
      !body.message.trim() ||
      body.message.length > 320
    )
      return finish(400);
    const now = Date.now();
    if (planning) {
      // Never use a pay-as-you-go OpenAI key for background decisions.
      if (body.automatic && !env.OPENCODE_API_KEY) return finish(503);
      if (now < nextPlan) return finish(429);
      nextPlan = now + 29000;
    } else {
      if (now < next) return finish(429);
      next = now + 3000;
    }
    try {
      let payload;
      if (env.OPENCODE_API_KEY) {
        const questions = {};
        if (planning) {
          body.villagers.forEach(([job, action, energy, hunger, stress, fish], i) => {
            questions[`npc${i}`] = {
              type: 'choice',
              criteria,
              instructions: `What should this ${job} do next? Currently ${action}. Energy ${energy}/10, hunger ${hunger}/10, stress ${stress}/10, fish to sell: ${fish}.`,
            };
          });
        } else {
          questions.npc0 = {
            type: 'choice',
            criteria,
            instructions: `As a village ${body.role}, which action best responds to the visitor's message?`,
          };
        }
        payload = {
          model: planning ? 'gemini-decision-1' : 'jev-1.14',
          state: planning
            ? `Village in Odisha. Weather: ${body.raining ? 'rain' : 'dry'}.`
            : body.message,
          questions,
        };
      } else {
        payload = {
          model: env.OPENAI_MODEL || 'gpt-4o-mini',
          max_completion_tokens: 240,
          response_format: { type: 'json_object' },
          store: false,
          messages: [
            {
              role: 'system',
              content: planning
                ? `Plan life in a village in Odisha. Rows are role, current action, energy, hunger, stress (0-10), fish to sell. Choose independently considering weather and needs. Prefer continue for work, school, sleep or a pending sale. Respond only in JSON with "choices": one string per row in order from ${options.join(', ')}.`
                : `You are a fictional ${body.role} in an Odisha village. Reply in character in two short sentences. Never request private information. Return JSON with "answer" and your next physical "choice" from chat, dance, wave, rest, tea, shelter.`,
            },
            {
              role: 'user',
              content: planning
                ? JSON.stringify({ raining: body.raining, villagers: body.villagers })
                : body.message,
            },
          ],
        };
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'User-Agent': 'RapeyaVillage/1.0',
        },
        body: JSON.stringify(payload),
      });
      if ([401, 402, 403, 429].includes(response.status)) return finish(response.status);
      if (!response.ok) return finish(502);
      const result = await response.json();
      if (env.OPENCODE_API_KEY) {
        const actions = Object.keys(payload.questions).map((id) => result.answers[id].choice);
        if (!actions.every((action) => options.includes(action))) return finish(502);
        if (planning) return finish(200, { choices: actions });
        const choice = actions[0];
        const replies = {
          dance: 'Come on, let’s dance!',
          wave: 'Namaskar! Good to see you.',
          rest: 'I could use a short break.',
          tea: 'I’m heading to the stall for tea. Come along!',
          shelter: 'Let’s find somewhere dry.',
          continue: 'Let me finish what I’m doing first.',
        };
        return finish(200, { choice, answer: replies[choice] });
      }
      const { answer, choice, choices } = JSON.parse(result.choices[0].message.content);
      if (planning) {
        if (
          !Array.isArray(choices) ||
          choices.length !== body.villagers.length ||
          !choices.every((v) => options.includes(v))
        )
          return finish(502);
        return finish(200, { choices });
      }
      if (typeof answer !== 'string' || !answer.trim()) return finish(502);
      finish(200, { answer, choice: options.includes(choice) ? choice : 'chat' });
    } catch {
      finish(502);
    }
  });
}
export default defineConfig({
  server: { allowedHosts: ['.trycloudflare.com'] },
  preview: { allowedHosts: ['.trycloudflare.com'] },
  build: { target: 'esnext' },
  optimizeDeps: { exclude: ['weedsjs', 'three/addons/loaders/KTX2Loader.js'] },
  plugins: [
    viteSingleFile(),
    { name: 'village-local', configureServer: configure, configurePreviewServer: configure },
  ],
});
