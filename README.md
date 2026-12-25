# Mechatronics Virtual Lab

[![tests](https://github.com/ethantr998-blip/mechatronics-virtual-lab/actions/workflows/tests.yml/badge.svg)](https://github.com/ethantr998-blip/mechatronics-virtual-lab/actions/workflows/tests.yml)

Three training tools for mechatronics that run in the browser: wire a control cabinet, program a PLC, find faults in a sorting station. English and Vietnamese, nothing to install.

### [Open the lab](https://ethantr998-blip.github.io/mechatronics-virtual-lab/)

[![Wiring bench with a running motor starter](docs/images/wiring-bench.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-bench/)

## The tools

**[Wiring bench](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-bench/).** Place every wire yourself, switch on 400 V and start a three-phase motor. Measure with a multimeter, clamp meter and insulation tester. Seven guided exercises and six hidden faults.

**[PLC trainer](https://ethantr998-blip.github.io/mechatronics-virtual-lab/plc-trainer/).** Ten ladder logic lessons on a virtual S7-1200, from a single lamp to a traffic light. Live signal flow as in TIA Portal; every program is checked automatically.

**[Sorting station](https://ethantr998-blip.github.io/mechatronics-virtual-lab/sorting-station/).** Program a conveyor that separates metal from plastic. Then a fault is built in, and you diagnose it with a multimeter as in the practical part of the German final exam (AP2), including the electrical safety rules.

| PLC trainer | Sorting station |
| :---: | :---: |
| [![Ladder program with live signal flow](docs/images/plc-trainer.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/plc-trainer/) | [![Cylinder pushing a metal part off the conveyor](docs/images/sorting-station.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/sorting-station/) |

## How the wiring bench works

There are no scripted results. Every wire, contact, coil and motor winding is a resistor in one network, solved ten times per second: AC as phasors, DC separately. So wrong wiring behaves like wrong wiring. A short circuit trips the breaker, swapped phases reverse the motor, a wrong delta connection burns it.

## Tests

```bash
node --test tests/*.test.js
```

14 tests cover the solver: voltages, motor starter, overload, residual current, timer relay, meters, and whether each hidden fault accepts only its own diagnosis. The ten PLC lessons and the sorting station carry their own automatic checker.

## Structure

| Path | Content |
| :--- | :--- |
| `wiring-bench/` | circuit solver and user interface |
| `plc-trainer/`, `sorting-station/` | one self-contained page each |
| `shared/` | language switch and navigation |

Plain HTML, CSS and JavaScript without libraries. To run it locally, open `index.html`.

Built with AI assistance (Claude Code). The wiring topics follow the PHAN ACADEMY video course on industrial circuits. Learning tools only; they do not replace the safety rules for real equipment.
