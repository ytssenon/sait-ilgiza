# Сайт Ильгиза

Одностраничный магазин 3D-фигурок с живым бананом. Чистые HTML, CSS и JavaScript: сборка не нужна, сервер подходит любой статический.

## Запуск на GitHub Pages

Settings → Pages → Source: **Deploy from a branch** → ветка `main`, папка `/ (root)` → Save. Через минуту сайт откроется по адресу `https://<логин>.github.io/<репозиторий>/`.

Локально: `python3 -m http.server` в папке проекта. Двойным щелчком по `index.html` сайт не заработает: браузер не загружает модули с диска.

## Что поменять

| Что | Где |
| --- | --- |
| Почта, телефон, Телеграм, цена, вход через Google | `js/config.js` |
| Товары, услуги, вопросы и ответы | `js/data.js` |
| Цвета и шрифты | начало `css/style.css` |
| Банан и фигурки | `blender/*.py` |

## Вход через Google

1. На [console.cloud.google.com](https://console.cloud.google.com/apis/credentials) создай OAuth Client ID типа «Веб-приложение».
2. В «Разрешённые источники JavaScript» добавь адрес сайта, например `https://логин.github.io`.
3. Впиши Client ID в `GOOGLE_CLIENT_ID` в `js/config.js`.

Пока поле пустое, кнопка Google выполняет демо-вход под именем «Гость».

## Что здесь ненастоящее

Регистрация и касса учебные. Сервера нет: пароль и данные оплаты никуда не уходят и не сохраняются. В браузере запоминаются только имя, корзина и тема.

## Из чего сделано

Blender 5.2 (модели и рендеры), Canva (две иллюстрации), [Three.js](https://threejs.org), [GSAP](https://gsap.com), шрифты [Unbounded](https://fonts.google.com/specimen/Unbounded) и [Onest](https://fonts.google.com/specimen/Onest) по лицензии OFL.
