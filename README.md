# Orarul Școlii

Aplicație pentru alcătuirea orarului: clase, profesori, constrângeri, laboratoare, apoi PDF.
Datele se salvează în browser; nu există cont și nici bază de date.

## Pornire în Visual Studio Code

1. Instalează [Node.js](https://nodejs.org) (versiunea 22 sau mai nouă).
2. În Visual Studio Code: **File → Open Folder** și alege acest folder. Nu ai nevoie de extensii.
3. Deschide **Terminal → New Terminal** și scrie:

```sh
npm install
npm run dev
```

4. Deschide în browser adresa afișată în terminal.

Teste: `npm test`

## Unde găsești codul

| Fișier | Ce face |
| --- | --- |
| `src/routes/` | Cele cinci pagini: școala, clase, profesori, constrângeri, orar |
| `src/components/orar/` | Bucățile de interfață folosite de pagini |
| `src/lib/orar/types.ts` | Forma datelor, materiile și profilurile |
| `src/lib/orar/store.ts` | Salvarea în browser |
| `src/lib/orar/solver.ts` | Generatorul de orar |
| `src/lib/orar/timetable.ts` | Verificarea datelor și construirea orarului |
| `src/lib/orar/pdf.ts` | Fișierul PDF |
| `src/styles.css` | Culorile și fonturile |
