# TaskTide – demo

Klikalne demo interfejsu TaskTide, asystenta pracy biurowej. Statyczna strona bez backendu i bez prawdziwego AI. Osoby i dane są fikcyjne, a stan zapisuje się tylko w przeglądarce (`localStorage`).

## Uruchomienie

```bash
python3 -m http.server 8000
```

Potem otwórz <http://localhost:8000>. Nie ma procesu budowania. Do publikacji wystarczy wgrać cały folder na dowolny hosting statyczny.

## Pliki

- `index.html` – szkielet strony
- `styles.css` – kolory i układ
- `app.js` – stan, ekrany i akcje
- `fonts/` – Inter, licencja SIL OFL (`fonts/OFL.txt`)
