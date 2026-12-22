Solar Orbiter EUI / SDO AIA PNG previews
=========================================

The v1.4 synoptic previews cover 00 and 12 UTC. Find their source data
under ../fits/ by keeping the folder and changing .png to .fits. Use
the FITS arrays and headers for scientific measurements. EUI/ contains
single-camera FSI previews only. Their existing v1.2 URLs are unchanged.

The color range for each component is fixed over the entire release.
See scales.csv for the numerical display limits and colormaps. No
per-frame histogram adjustment is used. Display clipping does not
modify the FITS arrays.

EUI/174 and EUI/304
    On 2026-12-22 we regenerated all 5,779 FSI previews from L1 data.
    For each detector pixel we calculate

        I [DN/s] = L1 DN / flat(x, y, observation time) / XPOSURE [s].

    These are the only intensity corrections. No model input
    normalization or conversion to AIA-equivalent brightness is used.
    The flat is Junmu Youn's research calibration. It uses eight
    reference dates per channel and interpolates by detector dose.
    Outside the reference period (2022-03-14 to 2026-03-25), the
    closest reference is used. TEXTRAP is True for these 1,099 images.
    RMEAS marks the measured radius in pixels. The outer profile is
    extrapolated. The final 32 detector columns have unit response.
    For 12 partial frames we use the matching detector window from
    PXBEG1/2 and PXEND1/2 before resampling.

    The PNG metadata records XPOSURE, FLATCOR, ModelNormalization,
    ANCHOR1, ANCHOR2, DOSEFRAC, TEXTRAP, RMEAS and FlatProfileSHA256.
    SHA256 identifies the source L1 FITS. The checksum in catalog.json
    identifies the rendered PNG.

EUV display
    The display uses the logarithmic transfer functions and SunPy
    SDO/AIA colormaps of fits2pngV3.5. FSI 174 uses the AIA 171 palette
    and FSI 304 uses the AIA 304 palette. Synoptic maps use AIA-equivalent
    DN/s. FSI uses the corrected DN/s above. The fixed display limits
    for FSI are 25 to 2000 DN/s at 174 Å and 8 to 200 DN/s at 304 Å.

    With L denoting the listed logarithm, the 8-bit color index is
    trunc(255 * (L(clip(I, vmin, vmax)) - L(subtract_reference))
              / (L(vmax) - L(denominator_reference))).
    Negative indices map to the lowest color. The 94 and 335 channels
    use 0.1 in the denominator and 0.15 for the lower clipping limit.
    The 304 channel subtracts log2(10) after clipping to [8, 200].

Thermal products
    The four band maps and total EM use log10 of EM in cm^-5.
    Mean temperature and temperature width use linear MK. Chi_squared
    uses a linear display from 0 to 20. Values above 20 remain in the
    source FITS. These thermal maps use Turbo. See ../fits/README.txt
    for definitions and limitations of the fit statistic.

Instrument outlines
    Cyan marks AIA and pink marks FSI. Each region has a one-pixel
    outline on its own side. In areas observed by both instruments,
    the outline follows the larger v1.4 blending weight. Ties go to
    AIA. For EUV, the comparison uses the valid inputs in that channel.
    For thermal products it uses the weights applied before deriving
    the displayed quantity. Both views may contribute within an outline.
    These lines appear only in the synoptic PNG previews.

Geometry
    Synoptic maps span 0 to 360 degrees in Carrington longitude.
    The vertical coordinate is proportional to the sine of latitude.
    Map timestamps give the nominal UTC slot. Gray indicates missing
    measurements or nonpositive EM.

    FSI previews show the recorded L1 detector area and a cutout with
    half-width 1.35 apparent solar radii about the WCS solar center.
    The detector orientation is preserved. Resampling operates on
    linear intensity before display. Gray marks areas outside the
    recorded field or invalid pixels.

PNG metadata includes the source filename and SHA-256, color scale,
limits and palette. catalog.json rows list filename, byte count, PNG
SHA-256 and UTC modification time. files.txt gives direct PNG URLs.
