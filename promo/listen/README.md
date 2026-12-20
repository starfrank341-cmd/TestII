# Пробы для «Последнего сердца»

[Послушать в браузере](https://starfrank341-cmd.github.io/TestII/promo/listen/) · [Один MP3](https://starfrank341-cmd.github.io/TestII/promo/listen/all.mp3)

В оценке 7/10 тестер выделил «Одну жизнь», «Последнее сердце» и «Хор теней». В старом голосе заметен акцент. После сравнения пяти голосов тестер выбрал № 5, Дмитрия. В [общем ролике](../../play/story.html) он произносит новые реплики с паузами перед ударами и с более выразительной интонацией. Пробы ниже остались для сравнения.

| Начало | Голос | Файл |
| --- | --- | --- |
| 0 с | 1 · Евгений | [eugene.mp3](eugene.mp3) |
| 10 с | 2 · Ксения | [kseniya.mp3](kseniya.mp3) |
| 20 с | 3 · Айдар | [aidar.mp3](aidar.mp3) |
| 30 с | 4 · Денис | [denis.mp3](denis.mp3) |
| 40 с | Исходный Дмитрий | [original.mp3](original.mp3) |

Начало каждой фразы одинаково во всех вариантах. Темп речи естественный для модели. Ударения заданы в [сценарии](build.py). Дмитрий взят из [существующей дорожки](../voice/boss.wav) с изменением пауз и громкости. Образцы служат для выбора голоса и не включены в рекламный архив.

## Источники и повторная сборка

Варианты 1–3 получены через [Silero Models](https://github.com/snakers4/silero-models), Silero Team, версия v5_6_ru, для некоммерческого сравнения. Модель распространяется на условиях [CC BY-NC-SA 4.0](https://github.com/snakers4/silero-models/blob/master/LICENSE). Перед коммерческим использованием уточни условия у правообладателя. Вариант 4 использует [Piper Denis medium](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/denis/medium), прежняя запись использует [Dmitri medium](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/dmitri/medium). В карточках обоих голосов указана лицензия наборов данных CC0.

Для сборки нужны Python 3.12, NumPy, SciPy, torch 2.8.0 CPU, piper-tts 1.9.2 и FFmpeg с libmp3lame. Сохрани [модель Silero](https://models.silero.ai/models/tts/ru/v5_6_ru.pt) в отдельном каталоге под именем v5_6_ru.pt. Туда же положи файлы ONNX и JSON из карточки Denis под именами denis.onnx и denis.onnx.json. Модели не входят в репозиторий.

Из корня репозитория запусти `python3 promo/listen/build.py /путь/к/моделям`, затем `python3 promo/listen/check.py`. Проверка сравнивает порядок фрагментов, длительность, громкость и наличие речи. Интонацию и акцент оценивает слушатель.
