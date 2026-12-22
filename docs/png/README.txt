Solar Orbiter EUI / SDO AIA PNG previews
=========================================

The v1.4 previews cover 00 and 12 UTC. EUI/ retains the v1.2 FSI previews. Synoptic FITS are under ../fits/. Keep the folder and
filename and change .png to .fits to find the source data. Use the FITS
arrays and headers for scientific measurements.

The color range for each component is fixed over the entire release.
See scales.csv for the numerical display limits and colormaps. No
per-frame histogram adjustment is used. Display clipping does not
modify the FITS arrays.

EUV
    The display uses the logarithmic transfer functions and SunPy
    SDO/AIA colormaps of fits2pngV3.5. FSI 174 uses the AIA 171 palette
    and FSI 304 uses the AIA 304 palette. Intensities are AIA-equivalent
    DN/s for synoptic maps and recorded DN divided by the exposure time
    for L1 FSI. Both are linear intensities before display scaling.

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
    These lines appear only in the PNG previews. Archived single-camera
    EUI images retain their original presentation.

Geometry
    Synoptic maps span 0 to 360 degrees in Carrington longitude.
    The vertical coordinate is proportional to the sine of latitude.
    Map timestamps give the nominal UTC slot. Gray indicates missing
    measurements or nonpositive EM.

    FSI previews show the full L1 detector frame and a cutout with
    half-width 1.35 apparent solar radii about the WCS solar center.
    The detector orientation is preserved. Resampling operates on
    linear intensity before display. Gray marks areas outside the
    recorded field or invalid pixels.

PNG metadata includes the source filename and SHA-256, color scale,
limits and palette. catalog.json rows list filename, byte count, PNG
SHA-256 and UTC modification time. files.txt gives direct PNG URLs.
