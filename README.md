# Tomato Haul Simulator

An interactive web simulation of fresh-tomato transport by truck in Nigeria (e.g. Kano → Lagos Mile 12).
Set the route, road roughness and potholes, packaging, stack height, truck, weather and vehicle faults,
then watch the load travel and see where and why the fruit is lost — and which packaging method pays best.

It is a single `index.html` (three.js r128 loads from cdnjs/jsDelivr; no build tools or server needed). Open it in a browser, or host it with GitHub Pages.

## Features

- **3D road scene** (three.js) – the truck and its stacked load on a textured highway with potholes, roadside trees that change with the region (savanna acacia and baobab in the north, palms and forest in the south), towns and villages with houses and shops near each city, poles, green city signs, checkpoints, breakdown triangles, day/night sun and headlights. Drag to orbit; chase/side/front/top cameras; the gimbal pod crates visibly stay level.
- **Trip simulation** – time-stepped every 2 min over each route leg; 2D animated side view of the truck with every stack cell coloured by damage; route map; layer × bed-position damage heatmap; vibration, pulp/air temperature and loss charts; trip event log.
- **Packaging options** – raffia basket, basket + paper liner, basket + liner + interlayer boards, plastic crate (RPC), nestable basket-size crate, and the **Gimbal Pod** (insulated, cooled, monitored box with crates on passive gimbals and spring-damper isolators).
- **Truck & driving** – open/covered/refrigerated body, leaf-spring vs air suspension, overloading, truck condition, driving style, departure time, night driving.
- **Weather** – origin/destination daytime highs, night drop, humidity, rain, cooling setpoint.
- **Faults & delays** – breakdowns, tyre bursts, cooling-unit failures (with/without monitoring alarms), accidents, checkpoints, driver rests.
- **Economics** – market price, quality premium, diesel, crew, cooling, return-trip cost of empties, pod capex amortisation, trucks needed for the consignment.
- **Compare all methods** – Monte Carlo runs of every packaging option under identical conditions (mean and P10–P90 saleable share, profit, cost per saleable kg).
- **Stress test** – sweep potholes, roughness, heat, stack height, overloading, breakdown rate, distance or ripeness.
- **Gimbal pod lab** – isolator transmissibility vs truck vibration peaks, pendulum swing frequency, static sag, payload trade-off, gimbal on vs locked.

## Calibration

The damage constants are fitted (`tools/calibrate.js`, Nelder–Mead) so the default Kano → Mile 12 scenario, with faults off, reproduces the published truck trials:

| Measured | Study | Model |
|---|---|---|
| Raffia baskets, 5 layers | 41.1% damaged | 41.4% |
| Plastic crates | 4.9% damaged | 5.1% |
| Bottom / middle / top basket layer | 49.8% / ≈37% / 45.7% | 46% / 38% / 46% |
| Weight loss, basket vs crate | 11% vs 5% | 9% vs 5% |
| Vibration on loaded trucks | 0.05–0.25 g RMS | within range |

The liner, interlayer-board, nestable-crate and gimbal-pod results are **model extrapolations, not measurements**.

## Model summary

For each cell (stack layer × front/middle/rear of the bed) a damage dose `D` accumulates from:

- **Vibration** – RMS g from road IRI and speed, rear-of-bed and stack-height amplification, suspension, container transmissibility, isolators.
- **Pothole shocks** – Poisson impacts per km; top layer of open baskets bounces hardest.
- **Compression** – stack weight carried by the fruit (baskets) or by container walls (crates, boards), with vibration-driven creep.
- **Turning / braking** – lateral forces rubbing fruit on container walls; reduced by the gimbal.

Damaged share = `1 − e^(−D)`. Bruised tissue rots with a Q10 temperature dependence; pulp temperature follows ambient, sun, respiration heat, ventilation, insulation, cooling and faults. Chilling below 10 °C and transpiration weight loss (VPD-driven) are included.

## Project layout

```
index.html                 built, self-contained page (open this)
src/engine.js              simulation engine (also runs in Node)
src/scene3d.js             3D roadside scene (three.js)
src/index.template.html    UI template; build.py inlines engine + scene
build.py                   python3 build.py  -> regenerates index.html
tools/calibrate.js         fits damage constants to the trial data
tools/show.js              prints per-container results for given constants
tools/montecarlo.js        Monte Carlo comparison in the terminal
```

```bash
python3 build.py                 # after editing src/
node tools/calibrate.js          # refit constants
node tools/show.js '{}'          # check calibration with current constants
node tools/montecarlo.js         # compare methods from the command line
```

## Limitations

- Calibrated on essentially one trial series (Kano → Mile 12); no measured vibration spectrum for Nigerian tomato trucks exists yet (road peaks come from US, Japanese and Sri Lankan trucks).
- Road values per leg, prices and fault rates are illustrative inputs — replace them with field observations.
- Use it to rank options and design field trials, not to forecast a specific trip.

## Key sources

- Babarinsa et al. (2018), plastic crate vs raffia basket, *Journal of Postharvest Technology* 6:70–79; RETASTE 2024 economics.
- Kok et al. (2019), Wageningen Food & Biobased Research Report 1906.
- Dari, Nenguwo & Afari-Sefa (2018), liner trial, *Journal of Postharvest Technology* 6(1):36–40.
- Hinsch et al. (1993), *Transactions of the ASAE*, truck vibration spectra.
- Bwade/Kefas et al. (2024), vibration intensity review, *CIGR Journal*.
- Yami et al. (2025), *Scientific Reports*; Yamauchi et al. (2026), IFPRI Discussion Paper 02410.

## Author

Abdullahi Adeyemi Asimiyu
