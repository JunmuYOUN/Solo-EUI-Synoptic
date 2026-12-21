Solar Orbiter EUI / SDO AIA synoptic archive
============================================

FSI L1 timeline
    The top strip covers the full ROB release 7.0 files_L1.txt inventory
    of regular, unflagged fsi174-image and fsi304-image exposures. Short,
    occulter, dark, LED and movement-flagged files are excluded. The
    times link directly to the original FITS at ROB. This coverage is
    independent of the synoptic maps. This site hosts no raw EUI FITS.
    Both lists every combination whose filename UTC times differ by
    at most 60.000 s, assigned to the 174 date even across midnight.
    A frame may appear in multiple pairs. Single channels include all
    regular exposures, including frames without a match.

    Monthly totals sum the daily counts for the selected mode. A zero
    means no matching observations. Blank cells fall outside the release.
    Select a month to see daily counts, then a date for hourly counts.
    Select an hour to list its FITS links. Both groups pairs by the 174
    timestamp in UTC. The day fraction counts UTC days with at least one
    match within the selected period.

Synoptic release v1.4
    The public selection contains 2,740 nominal slots at 00 and 12 UTC,
    from 2020-11-19 through 2026-08-31. All 15 components have a map
    at each selected slot except 304 Angstrom on 2025-03-30 at 12 UTC.
    This gives 41,099 FITS images. The time series has gaps. No temporal
    interpolation is applied. Each image is a 720 x 360 Carrington
    cylindrical equal-area grid. Unobserved pixels are NaN. A filename
    gives the nominal slot. Use the FITS headers for exposure times.

EUV_synoptic/
    Prepared AIA observations and FSI-based estimates are combined in
    AIA-equivalent DN/s. For the FSI view, calibrated 174 and 304 images
    supply the 171 and 304 maps. The 94, 131, 193, 211 and 335 maps use
    synthetic channels. Channel-specific radial corrections apply here.

DEM and projection
    Each observer is inverted on its own native grid. The inversion uses
    log10(T/K) from 5.0 to 7.0 in 20 bins with electron density 1e9 cm^-3.
    The six channels are 94, 131, 171, 193, 211 and 335 Angstrom for AIA.
    The FSI inversion uses measured 174 Angstrom (k = 0.5) in place of
    171 and the five synthetic channels. Neither inversion uses 304.
    The CEA projection accepts mu >= 0.1. The observer weights favor AIA
    in shared coverage. The 51% AIA floor is relaxed along a 12-pixel
    strip at the edge of AIA coverage. Only valid views contribute.

EM/
    Four emission measures in cm^-5 for 0.6-1, 1-2, 2-4 and 4-8 MK.
    Each band includes a radial correction before blending.

EM_total/
    Limb-corrected EM in cm^-5 over 0.1-10 MK. Each DEM bin is split at
    the band edges in linear temperature. Each view uses the four band
    factors before blending. The 0.1-0.6 MK and 8-10 MK tails inherit
    the nearest band factor. These tails account for the difference
    between this total and the sum of the four corrected bands.

Weighted_Temperature/ and Temperature_Width/
    M_j = sum_i [DEM_i * dT_i * T_i^j], with dT_i in K and geometric
    bin centers T_i in MK. The native moments are projected and blended
    with the v1.4 weights before taking ratios. M_0 is uncorrected.
    It can differ from the released EM_total near the limb.
    Weighted_Temperature is M_1/M_0 in MK. Temperature_Width is the
    standard deviation sqrt(M_2/M_0 - (M_1/M_0)^2) in MK. Both require
    positive total EM. Invalid variance is masked. These moments have
    no band-specific limb correction.

Chi_squared/
    For each view, sum (I - I_fit)^2 / variance over the six channels,
    using the forward response and error model of that DEM inversion.
    The channel variance is read_variance + I/gain + (0.1 I)^2.
    Native sums are projected and combined with the same v1.4 weights.
    This dimensionless diagnostic has no degrees-of-freedom scaling.
    It measures consistency of the inputs with the fitted DEM. The FSI
    view includes correlated model predictions. A blended value cannot
    be interpreted as a joint likelihood or a p-value.

Last modified gives the UTC archive file timestamp. Each catalog.json
row gives the filename, size in bytes and SHA-256 digest. files.txt
lists all direct HTTPS URLs in this format.
