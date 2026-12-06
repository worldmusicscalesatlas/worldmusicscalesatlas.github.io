# Research methods

## Pitch representation

A relative frequency ratio is expressed in cents:

```text
c = 1200 log2(f / f_reference)
```

The catalog stores adjacent interval sizes. Cumulative sums give pitch positions relative to zero. For octave-repeating models the duplicated octave endpoint is excluded from pitch matching. Open spans retain the final documented pitch.

## Numerical similarity

The existing alignment method compares ordered pitch positions. A matched pair costs the absolute cent difference; an unmatched pitch costs a configurable penalty (100 cents by default). Dynamic programming finds the minimum total cost, divided by the larger pitch count. Open spans and octave-repeating models are not ranked against one another.

The alternative-reference option tests rotations of the primary octave model. It does not establish the cultural tonic or a shared musical origin. A small score describes numerical proximity, not a probability that two musical systems are identical.

## Catalog statistics

The [research laboratory](https://worldmusicscalesatlas.github.io/lab.html#statistics) calculates interval histograms and regional and pitch-count distributions from the filtered catalog. Each model distributes its total weight equally among its adjacent intervals. Users can give equal weight to records, distinct exact numerical signatures, or geographical entries. These weights describe the available sample; none makes it representative of world music.

PCA uses centered cumulative pitch-position vectors from octave models with the same pitch count, excluding the fixed reference at zero. It is not rotation-aligned or standardized. The selectable distance matrix uses the ordered alignment metric, and hierarchical clustering uses average linkage. Export results with the selection and relevant settings.

## Recordings and tuning comparisons

The [audio tool](https://worldmusicscalesatlas.github.io/lab.html#audio) decodes a local file and analyzes one channel. It is intended for monophonic recordings of steady notes, not chord transcription. The nominal frequency range is 65–2000 Hz. Files are limited to 25 MiB and a decoded duration of 0.3–60 seconds.

The periodicity estimator samples approximately 93 ms windows at 100 ms intervals. Stable segments require at least three consecutive frames, periodicity of at least 0.88 and a spread no greater than 15 cents. Clustered pitch estimates should be reviewed before a tuning model is constructed. Audio is not uploaded; exported numerical results can be retained separately.

The comparison tab includes nearest-grid EDO residuals and collision counts, bounded rational approximations and deterministic perturbation tests. The latter vary the input positions and unmatched-pitch penalty across 15 scenarios. They are sensitivity checks, not confidence intervals. Ratio fitting is an independent approximation of each pitch and does not reconstruct historical just intonation.

Synthetic signal tests establish computational behavior under controlled inputs. Physical microphone accuracy, real recordings and performance interpretation require separate validation.

[Application methodology](https://worldmusicscalesatlas.github.io/explore.html#methodology) · [YIN reference](https://pubmed.ncbi.nlm.nih.gov/12002874/)
