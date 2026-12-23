import {bot} from './bot';

async function bootstrap() {
  const miniAppUrl = process.env.TELEGRAM_MINI_APP_URL;
  if (!miniAppUrl) throw new Error('TELEGRAM_MINI_APP_URL sozlanmagan.');

  await bot.api.setChatMenuButton({
    menu_button: {
      type: 'web_app',
      text: 'Ilovani ochish',
      web_app: { url: miniAppUrl },
    },
  });

  bot.start();
  console.log('Paxtaobod bot ishga tushdi. Telegram menyusida Ilovani ochish tugmasi sozlandi.');
}

bootstrap().catch(error => {
  console.error('Botni ishga tushirishda xatolik:', error);
  process.exit(1);
});
