# Persian computational evidence audit — 2026-12-08

Related to issue #17. Base commit: b9acbeab7b27a48fc8576253249e0d226bc51019. Scope: IR-MT-01–15 only.

## Original source

Darabi, N., Hamed Azimi, N., and Nojumi, H. (2006). *Recognition of Dastgah and Maqam for Persian Music with Detecting Skeletal Melodic Models*. The section entitled **Detecting scale** lists the computational reference models in 60 equal divisions. [Original paper text](https://citeseerx.ist.psu.edu/document?doi=a7380287139a6d6fabdbcd3e73e996bcbe7b9b5a&repid=rep1&type=pdf) · [Author-uploaded copy](https://www.researchgate.net/publication/252067675_RECOGNITION_OF_DASTGAH_AND_MAQAM_FOR_PERSIAN_MUSIC_WITH_DETECTING_SKELETAL_MELODIC_MODELS) · [Secondary transcription](https://www.microtonaltheory.com/microtonal-ethnography/persian-dastgahs).

The original extracted text was accessible via CiteSeerX and Academia; the author-uploaded ResearchGate record provides corroborating bibliographic provenance. Attempts to retrieve the original PDF page image failed. The authors adapted existing scale definitions using Farhat's work and their own judgment; this is not direct measurement data. Their separate introductory 53-division example is not the 60-division reference list and was not substituted for it.

## Numerical check

Each printed adjacent integer step is multiplied by 1200/60 = 20 cents. The ordered vectors and accumulated pitch positions agree exactly with both the Atlas and the secondary ledger for all 15 records, spanning 1200 cents each. No pitch changes are needed.

| Catalog ID | Model | Original adjacent steps | Result |
|---|---|---|---|
| IR-MT-01 | Shur | 6, 9, 10, 10, 5, 10, 10 | Exact |
| IR-MT-02 | Dashti | 6, 9, 10, 10, 5, 10, 10 | Exact |
| IR-MT-03 | Bayat-e Kord | 6, 9, 10, 10, 5, 10, 10 | Exact |
| IR-MT-04 | Abu Ata | 6, 9, 10, 10, 5, 10, 10 | Exact |
| IR-MT-05 | Bayat-e Tork | 10, 10, 5, 10, 10, 7, 8 | Exact |
| IR-MT-06 | Afshari | 10, 6, 9, 10, 10, 5, 10 | Exact |
| IR-MT-07 | Nava | 10, 5, 10, 10, 6, 9, 10 | Exact |
| IR-MT-08 | Homayun | 6, 14, 5, 10, 5, 10, 10 | Exact |
| IR-MT-09 | Esfahan | 10, 5, 10, 10, 6, 14, 5 | Exact |
| IR-MT-10 | Mokhalef-e Segah | 10, 5, 10, 10, 6, 11, 8 | Exact |
| IR-MT-11 | Esfahan-e Ghadim | 10, 5, 10, 10, 6, 11, 8 | Exact |
| IR-MT-12 | Bidad | 10, 5, 10, 10, 6, 14, 5 | Exact |
| IR-MT-13 | Ist-e Dovom-e Homayun | 10, 6, 14, 5, 10, 8, 7 | Exact |
| IR-MT-14 | Segah | 7, 10, 7, 8, 10, 10, 8 | Exact |
| IR-MT-15 | Chahargah | 7, 13, 5, 10, 6, 14, 5 | Exact |

The original source groups several named models under identical numerical patterns: Shur/Dashti/Bayat-e Kord/Abu Ata; Mokhalef-e Segah/Esfahan-e Ghadim; and Esfahan/Bidad. These are source-specific pitch inventories, not evidence that the modes or melodic practices are equivalent.

## Changes and remaining limits

- Update all 15 catalog evidence labels and generated pages to record the original computational text check.
- Preserve the existing secondary review records and add 15 original-text records to the existing published interval ledger.
- Add an exact integer-vector regression test; update the prior ledger count assertion and README.
- Retain page-image pending labels (195 pending overall); do not upgrade to acoustic verification.
- No changes to pitches, source IDs, catalog size, interface or audio functionality.
