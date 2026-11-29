# Maneta v02 printable parts

[Assembly, wiring and simulator setup](../../docs/bluetooth-brakes.md#maneta-v02) · [Print package](../../docs/workshop/downloads/maneta-v02-print-files.zip) · [Maneta v01 archive](../maneta-v01/README.md)

Maneta v02 is the current printed Bluetooth brake prototype for the indoor simulator. It uses a slotted base, a common V-saddle and two cable ties per side. The assembled levers have sent live BLE readings from both sensors; [full-stroke magnetic and on-bike checks remain pending](../../docs/bluetooth-brakes.md#bench-acceptance).

The v01 levers, upper guides and sensor covers are identical to the corresponding v02 meshes. To convert a v01 pair, print the two v02 bases and two copies of the saddle.

## Check reach before printing

Print the [original two-page A4 fitting template](Plantilla-brides-1a1.pdf) at **100% / actual size** and check its **50 mm** scale line with a ruler. Page 1 is right, page 2 is left. Align the dashed line with the handlebar axis. Check your normal hand position, clearance to existing controls and room for the 28 mm-long plate. The template checks plan-view reach. Check height and grip clearance with the actual parts.

## Print one hand

The original filenames match the OpenSCAD selectors. The meshes use millimetres and are already in print orientation.

| Part | Right hand | Left hand | Copies per lever |
| --- | --- | --- | ---: |
| Slotted base | [base.stl](STL/dreta/base.stl) | [base.stl](STL/esquerra/base.stl) | 1 |
| Moving lever | [palanca.stl](STL/dreta/palanca.stl) | [palanca.stl](STL/esquerra/palanca.stl) | 1 |
| Upper guide | [guia.stl](STL/dreta/guia.stl) | [guia.stl](STL/esquerra/guia.stl) | 1 |
| Sensor cover | [tapa.stl](STL/dreta/tapa.stl) | [tapa.stl](STL/esquerra/tapa.stl) | 1 |
| V-saddle | [sella.stl](STL/comuna/sella.stl) | [same saddle](STL/comuna/sella.stl) | 1 |

Print **five pieces per hand**, ten for a pair. Start with PETG, 0.2 mm layers, four perimeters and 35–45% infill. Check the two blind cavities, pin fit and smooth travel on the parts you print.

## Mount with cable ties

1. Seat the saddle's tongue in the underside of the base. Put a 1–2 mm non-slip rubber pad between the V and the bar, and trim the pad to the saddle.
2. Thread two reusable flat nylon cable ties (4.8–5 mm wide) through the plate slots. Each tie crosses the top through the pair of slots at the same position along the bar and loops underneath the bar. Check the needed length around the actual assembly. The supplied guide uses about 200 mm as a starting point.
3. Keep the heads accessible at the side, away from your palm. Tighten the ties alternately by hand with the saddle seated on both sides. Keep cables and housings clear of the ties.
4. On the stationary trainer, pull and release the levers and check the base for rotation, tie movement and interference with the original controls. Correct the fit before use. This assembly is for a stationary simulator.

The nominal pivot offset from the bar axis is 45 mm, with about 55 mm to the finger and a mechanical travel limit of 22°. The [full assembly and sensor steps](../../docs/bluetooth-brakes.md#mechanical-assembly) cover the pins, spring, rubber stop, diametric magnet and fixed AS5600. Confirm magnetic status through the full stroke before securing the final sensor spacing.

## Enclosure and cable strain relief

An off-the-shelf polycarbonate project box can hold the T-Beam and multiplexer together. For the acrylic-cased T-Beam, consider the **Hammond 1554H2GYCL** (180 × 119 × 61 mm outside) and check the actual fit with the USB plug, antenna connector and both cable bends before buying or drilling. Screw the boards onto insulating standoffs or secure the existing case to the base. Keep USB-C and reset access. A short panel USB-C data extension can bring the USB connection to the outside. [Enclosure and drawings](https://www.hammfg.com/part/1554H2GYCL).

- Use a cable gland sized to the **measured outer diameter of each jacketed lever cable**. A rubber grommet protects against a sharp edge and needs a separate internal clamp to take the pull. [Example gland and gripping ranges](https://www.heyco.com/wp-content/uploads/2024/09/Hybrid-Cordgrips-Metric.pdf).
- Anchor the outer jacket to a stationary part at both ends. Inside the box, use a screw-mounted cable clamp or tie base and leave a short relaxed loop to the PCB. At the lever, fix the jacket to the fixed base or cover and keep the individual wires clear of the moving lever and spring. Heat-shrink insulates individual joints. Leave slack so the cable can move without flexing at the end of the soldered section.
- A small dab of flexible, non-corrosive electronics-grade RTV is optional after mechanical anchoring. Keep it away from contacts and moving parts and let it cure before closing the box. Household acetoxy silicone releases acetic acid while curing and is unsuitable around the electronics. [Electronics-grade RTV example](https://www.momentive.com/content/dam/momentive/en-us/products/tds/snapsil/snapsil-rtv162.pdf).

## Edit and export

Open [maneta.scad](maneta.scad) in OpenSCAD 2021.01 or newer. Select `costat` (`dreta` for right, `esquerra` for left) and `peca` (`base`, `palanca`, `guia`, `tapa` or `sella`), press F6 and export STL. `conjunt` shows the assembly. `angle` changes the preview lever angle and `explode` separates the parts for inspection. Use the common `sella.stl` for either hand.

`diam_imant` and `gruix_imant` set the magnet diameter and thickness (nominal disc Ø6 × 2.5 mm). `joc_radial` sets pivot clearance and `altura_espai_sensor` adjusts room under the cover. Measure the magnet and the PCB before editing those values.

The nine STLs, OpenSCAD source and A4 PDF preserve the supplied files byte for byte. The original render has Catalan labels. [Source and file checksums](source-manifest.json).
