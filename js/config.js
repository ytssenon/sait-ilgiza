/* Всё, что можно поменять без знания кода. */
export const CONFIG = {
  // Вход через Google. Создай Client ID (тип «Веб-приложение») на console.cloud.google.com
  // и добавь адрес сайта в «Разрешённые источники JavaScript». Пока пусто, работает демо-вход.
  GOOGLE_CLIENT_ID: '',

  // Контакты на красной странице. Сейчас это заглушки, впиши свои.
  EMAIL: 'hello@example.com',
  CONTACTS: [
    { label: 'Почта', value: 'hello@example.com' },
    { label: 'Телефон', value: '+7 000 000-00-00' },
    { label: 'Телеграм', value: '@твой_ник' },
  ],

  PRICE: 15,
};
