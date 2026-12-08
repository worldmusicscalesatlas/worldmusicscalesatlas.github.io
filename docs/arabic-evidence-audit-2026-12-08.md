# Arabic maqam numerical evidence review — 2026-12-08

Scope: issue #17; read-only audit of all 59 pending Arabic models against the publicly accessible secondary computational tables. Catalog blob checked: `7b78bfa8b1121e6f4e3d5d581f67def8f353f8f3`. No changes to pitch data or audit statuses are proposed at this stage.

## Sources and method

- 24-EDO: https://www.microtonaltheory.com/microtonal-ethnography/arabic-maqamat — section "All The Maqamat In 24-EDO", including the extended forms. For the eight AR-01–08 records, the same table provides a secondary cross-check; the cited MaqamWorld reference was consulted for modal context, not independently transcribed from its staff images.
- MaqamWorld: https://www.maqamworld.com/en/maqam.php — explains the modal structure and ajnas. Numerical agreement does not establish performed intonation, sayr or cultural equivalence.
- 53-EDO: https://www.microtonaltheory.com/microtonal-ethnography/arabic-maqamat-in-53-edo-per-alsiadi — section "Alsiadi's 53-EDO Arabic Maqamat". The underlying Alsiadi notation has not been independently checked.

For 24-EDO, subtract successive published step positions and multiply by 50 cents. For 53-EDO, multiply each published adjacent step count by 1200/53. Compare the complete ordered vector, not only its sum, with tolerance 1e-7 cents for stored rounding. Preserve open spans and distinguish ascending playback of descending-form inventories from melodic performance. All 59 vectors match the secondary numerical tables; maximum absolute difference 7.358e-10 cents. This is a secondary-source transcription audit, not a primary evidence review.

## Record-level results

| Catalog ID | Division | Adjacent integer steps | Total steps | Result |
|---|---:|---|---:|---|
| AR-01 | 24 | 4, 4, 2, 4, 4, 4, 2 | 24 | Match |
| AR-02 | 24 | 4, 3, 3, 4, 4, 3, 3 | 24 | Match |
| AR-03 | 24 | 3, 3, 4, 4, 2, 4, 4 | 24 | Match |
| AR-04 | 24 | 3, 3, 4, 4, 3, 3, 4 | 24 | Match |
| AR-05 | 24 | 2, 6, 2, 4, 2, 4, 4 | 24 | Match |
| AR-06 | 24 | 2, 4, 4, 4, 2, 4, 4 | 24 | Match |
| AR-07 | 24 | 4, 2, 4, 4, 2, 6, 2 | 24 | Match |
| AR-08 | 24 | 4, 2, 4, 4, 2, 4, 4 | 24 | Match |
| AR-MT-01 | 24 | 4, 4, 2, 4, 4, 4, 2 | 24 | Match |
| AR-MT-02 | 24 | 4, 4, 2, 4, 4, 2, 4 | 24 | Match |
| AR-MT-04 | 24 | 3, 4, 3, 3, 4, 4, 3 | 24 | Match |
| AR-MT-05 | 24 | 4, 2, 4, 4, 3, 3, 4 | 24 | Match |
| AR-MT-06 | 24 | 2, 4, 6, 2, 2, 6, 2 | 24 | Match |
| AR-MT-07 | 24 | 3, 4, 2, 6, 2, 6, 1 | 24 | Match |
| AR-MT-10 | 24 | 3, 3, 4, 2, 6, 2, 4 | 24 | Match |
| AR-MT-11 | 24 | 4, 3, 3, 4, 4, 3, 3 | 24 | Match |
| AR-MT-13 | 24 | 2, 6, 2, 4, 3, 3, 4 | 24 | Match |
| AR-MT-14 | 24 | 2, 6, 2, 4, 2, 6, 2 | 24 | Match |
| AR-MT-15 | 24 | 3, 3, 4, 3, 3, 4, 4 | 24 | Match |
| AR-MT-16 | 24 | 3, 3, 4, 4, 2, 4, 4 | 24 | Match |
| AR-MT-17 | 24 | 3, 3, 4, 4, 3, 3, 4 | 24 | Match |
| AR-MT-18 | 24 | 3, 4, 2, 6, 2, 4, 3 | 24 | Match |
| AR-MT-19 | 24 | 4, 4, 2, 4, 4, 3, 3 | 24 | Match |
| AR-MT-21 | 24 | 2, 4, 4, 2, 4, 4, 4 | 24 | Match |
| AR-MT-22 | 24 | 4, 3, 3, 4, 4, 4, 2 | 24 | Match |
| AR-MT-23 | 24 | 5, 2, 4, 2, 4, 4, 3 | 24 | Match |
| AR-MT-26 | 24 | 4, 2, 4, 2, 6, 2, 4 | 24 | Match |
| AR-MT-27 | 24 | 4, 3, 3, 4, 3, 3, 4 | 24 | Match |
| AR-MT-28 | 24 | 4, 2, 6, 2, 2, 6, 2 | 24 | Match |
| AR-MT-29 | 24 | 4, 2, 6, 2, 4, 2, 4 | 24 | Match |
| AR-MT-30 | 24 | 3, 4, 2, 6, 2, 4, 3 | 24 | Match |
| AR-MT-31 | 24 | 4, 3, 3, 4, 4, 2, 4 | 24 | Match |
| AR-MT-33 | 24 | 3, 3, 2, 6, 2, 4, 4 | 24 | Match |
| AR-MT-34 | 24 | 2, 4, 2, 6, 2, 4, 4 | 24 | Match |
| AR-MT-35 | 24 | 6, 1, 3, 4, 4, 3, 3 | 24 | Match |
| AR-MT-36 | 24 | 2, 6, 2, 4, 2, 6, 2 | 24 | Match |
| AR-MT-37 | 24 | 4, 4, 2, 4, 2, 6, 2 | 24 | Match |
| AR-MT-38 | 24 | 3, 4, 3, 2, 2, 3, 4, 3 | 24 | Match |
| AR-MT-39 | 24 | 3, 4, 4, 3, 3, 4, 3 | 24 | Match |
| AR-MT-40 | 24 | 4, 3, 3, 4, 4, 2, 4 | 24 | Match |
| AR-MT-41 | 24 | 4, 3, 3, 4, 2, 6, 2 | 24 | Match |
| AR-MT-42 | 24 | 4, 3, 3, 4, 3, 3, 4 | 24 | Match |
| AR-MT-43 | 24 | 2, 6, 2, 4, 4, 2, 4 | 24 | Match |
| AR-MT-44 | 24 | 3, 1, 2, 4, 2, 6, 2, 4, 2, 6, 2 | 34 | Match |
| AR-MT-45 | 24 | 3, 3, 2, 6, 2, 4, 2, 6, 2 | 30 | Match |
| AR-MT-46 | 24 | 2, 4, 2, 6, 2, 4, 2, 6, 2 | 30 | Match |
| AR-53-01 | 53 | 9, 7, 6, 9, 9, 7, 6 | 53 | Match |
| AR-53-02 | 53 | 9, 7, 6, 9, 9, 4, 9 | 53 | Match |
| AR-53-03 | 53 | 9, 4, 14, 4, 9, 4, 9 | 53 | Match |
| AR-53-04 | 53 | 9, 7, 6, 9, 9, 7, 6 | 53 | Match |
| AR-53-05 | 53 | 9, 7, 6, 9, 9, 7, 6, 4, 14, 4 | 75 | Match |
| AR-53-06 | 53 | 9, 7, 6, 9, 9, 4, 9, 9, 7, 6 | 75 | Match |
| AR-53-07 | 53 | 9, 9, 4, 9, 9, 9, 4 | 53 | Match |
| AR-53-08 | 53 | 9, 7, 6, 9, 9, 4, 9 | 53 | Match |
| AR-53-09 | 53 | 9, 7, 6, 9, 6, 7, 9 | 53 | Match |
| AR-53-10 | 53 | 9, 7, 6, 9, 4, 9, 9 | 53 | Match |
| AR-53-11 | 53 | 9, 9, 4, 9, 9, 4, 9 | 53 | Match |
| AR-53-12 | 53 | 9, 9, 4, 9, 9, 6, 7 | 53 | Match |
| AR-53-13 | 53 | 9, 7, 6, 9, 9, 4, 9 | 53 | Match |

## Evidence limitations and flags

- AR-MT-44 (Bastanikar): the source's staff-note transcription and its final numerical table appear inconsistent. In particular, B half-flat → C → D does not imply the first two successive steps in the numerical table. The Atlas agrees with the table; retain pending status and inspect the underlying notation before changing any pitches.
- For descending or extended forms, the published table can select a narrower range than its prose pitch list. Do not equate this with a complete melodic sequence.
- AR-53-01–13: original Alsiadi diagrams remain outstanding, and the secondary author explicitly discusses interpretation and corrections in the wider collection. Do not promote these to primary-source verified.
- AR-01–08: direct staff-image review of the cited MaqamWorld source remains outstanding.
- All entries retain existing pending classifications; this review documents progress on the secondary numerical evidence only. Issue #17 remains open.

No new scale models, source code, generated pages, or website functionality are altered.
