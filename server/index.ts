import { createApp } from './app.js';
import { config, isGeminiConfigured } from './config.js';

const app = createApp();

app.listen(config.port, () => {
  console.info(
    JSON.stringify({
      event: 'server_started',
      service: 'briefready-api',
      port: config.port,
      aiConfigured: isGeminiConfigured(),
      model: isGeminiConfigured() ? config.geminiModel : null,
    })
  );
});
