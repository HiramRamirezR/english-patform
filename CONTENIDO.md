# Guía de contenido — Moonsforest (viaje a la montaña)

## Historia

- El alumno sube una montaña. Cada módulo es una altura (estación) del camino.
- **Moon es Virgilio**: el guía que acompaña al alumno de estación en estación.
- Entre módulos, una mini historia narra el ascenso (ver la parte de escenas más abajo).
- Al final de cada módulo hay un **jefe** (guardián de esa altura). Es la lección 20.

## Frases

- Solo frases que alguien diría en la vida real: saludos, preguntas, pedir cosas, hablar de uno mismo, de su familia, de su día.
- Nada de bloques sin sentido ("Ready Moon", "Goodbye sad girl"). Si una frase no suena natural en inglés, no va.
- Pocas palabras nuevas por lección: 2 a 4. Repasar lo visto antes.
- Todas las palabras de `vocab_new` y `vocab_review` deben existir en `public/data/dictionary.json` con traducción (`es`). Los sustantivos concretos llevan `emoji`.
- Español correcto: acentos, `¡` y `¿`, y sin errores de ortografía.

## Formato de cada módulo (`public/data/mN.json`)

```json
{
  "id": "m1",
  "title": "Módulo 1: Campamento Base",
  "description": "Una frase corta que describe la estación.",
  "lessons": [ ...20 lecciones... ],
  "evaluations": [ { "id": "m1_eval_1", "title": "...", "preview": {"en": "...", "es": "..."}, "lines": [ ... ] } ]
}
```

Cada lección:

```json
{
  "id": "m1l1",
  "title": "1.1: Hola y Adiós",
  "desc": "Saludos básicos.",
  "icon": "👋",
  "vocab_new": ["Hello", "Goodbye"],
  "vocab_review": [],
  "story": { "en": "...", "es": "..." },
  "flow": ["story_moment", "listen_click", "echo_chamber", "picture_it", "interstitial_moon", "echo_chamber_translation", "speed_speak", "memory_flip", "matching"]
}
```

- `flow` solo puede usar: `story_moment`, `listen_click`, `echo_chamber`, `echo_chamber_translation`, `picture_it`, `interstitial_moon`, `speed_speak`, `memory_flip`, `matching`, `drag_and_drop`, `boss_battle`.
- **No usar** `fill_in_blank` ni el formato antiguo de `steps`.
- La lección 20 de cada módulo termina en `boss_battle`.
- `id` sigue el patrón `mNlK`.

## Evaluación

- Cada módulo tiene una conversación de evaluación (`lines`) con roles `moon` y `student`.
- Usa el vocabulario del módulo. Es lo que el alumno graba y un maestro revisa.
- Los corchetes (`[tu nombre]`) son intencionales.

## Dónde se nota el progreso

- El mapa (`public/mapa.html`) tiene 20 nodos, `m1` a `m20`. Cada uno debe tener su JSON.

## Checklist antes de publicar un módulo

1. JSON válido y sin claves repetidas.
2. 20 lecciones con ids `mNlK`.
3. Solo actividades de la lista de arriba.
4. Todas las palabras del vocabulario existen en `dictionary.json`.
5. Ninguna frase inventada o sin sentido en inglés.
6. La lección 20 tiene `boss_battle`.
7. La evaluación usa el vocabulario del módulo.
