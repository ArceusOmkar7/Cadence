# Smart AIoT Hand Glove for Racket Sports

## Project Report

Submitted by: [Student name and roll number]

Under the guidance of: [Guide name and designation]

[Department name]  
[Institution name]  
[Academic year]

<!-- PAGEBREAK -->
# Certificate

This is to certify that the project report entitled **Smart AIoT Hand Glove for Racket Sports** is submitted by **[student name and roll number]** to **[institution name]** in partial fulfilment of the requirements for **[degree or course]**. The work described in this report was carried out under my guidance during **[academic year]**.

The report is submitted for evaluation subject to the rules and requirements of the institution.

Project Guide: ____________________    Head of Department: ____________________

Name and designation: _____________    Name and designation: __________________

Date: ____________________________    Institution seal: _____________________

<!-- PAGEBREAK -->
# Declaration

I declare that the project report entitled **Smart AIoT Hand Glove for Racket Sports** presents the work carried out by me/us under the guidance of **[guide name]** at **[institution name]**. Sources and external technologies used in the project are acknowledged in the references. This report has not been submitted for another qualification except where explicitly stated below.

[Add any required institutional wording or disclosure here. Each student should review this declaration before signing.]

Student name and roll number: ____________________

Signature: ____________________    Date: ____________________

<!-- PAGEBREAK -->
# Table of Contents

- Abstract
- 1 Introduction
- 2 Objectives and Scope
- 3 System Architecture
- 4 Hardware Design
- 5 Firmware and Communication
- 6 Stroke Recognition Method
- 7 Application and Simulation
- 8 Dataset and Evaluation
- 9 Results and Discussion
- 10 Limitations and Future Work
- 11 Conclusion
- References

<!-- PAGEBREAK -->
# Abstract

This project presents a wearable glove that records hand motion and grip-related signals for table tennis stroke recognition. An ESP8266 microcontroller collects data from an MPU6500 inertial measurement unit, five finger flex sensors and a palm force-sensitive resistor. Two ADS1115 converters digitise the resistive sensor signals. The firmware processes the sensor measurements and streams them over a local Wi-Fi network to a browser application through a relay.

The application detects candidate strokes, extracts motion features and uses an XGBoost classifier running in the browser to recognise forehand drive, backhand drive, smash, push and a none class. The prediction can be used by a three-dimensional table tennis rally simulation. In the project's leave-one-set-out evaluation of 169 held-out windows, the model using a 160 ms post-peak window achieved 77.5% pooled accuracy, while the 320 ms model achieved 80.5%. These results describe the available recordings and do not establish performance for all players or playing conditions.

# 1 Introduction

Racket sports require coordinated movement of the arm, wrist and fingers. A player's stroke is influenced by the speed and direction of the hand, the orientation of the racket and the way the handle is held. Feedback on these movements can help a player understand differences between attempts and make practice more engaging.

Visual observation and ordinary video are useful for coaching, but a camera may lose sight of the hand when the body or racket obstructs it. Video alone also does not directly measure grip-related pressure. A wearable sensor can capture motion and hand contact during a stroke, although it introduces its own challenges: limited processing resources, sensor drift, calibration and wireless data loss.

This project combines wearable sensing, local wireless communication and machine learning in a prototype glove. Its current classification and evaluation are centred on table tennis. The broader title reflects a possible direction for other racket sports; performance in those sports has not been established by the reported dataset.

# 2 Objectives and Scope

The main objective is to design a glove that can collect hand motion and grip-related measurements and use them in a responsive stroke recognition application. The specific objectives are:

- Measure acceleration, angular velocity, finger bend and palm pressure using a compact wearable assembly.
- Process and transmit sensor data from the microcontroller to a local computer over Wi-Fi.
- Detect candidate strokes and extract features suitable for classifying a small set of table tennis actions.
- Evaluate the classifier on held-out recording sets and present its predictions in an interactive application.
- Identify the practical limitations of the prototype and possible improvements.

The system is a research and demonstration prototype. Flex and force-sensitive resistor readings are relative sensor measurements; the project does not establish calibrated joint angles or medical-grade force measurements. The simulation is a feedback interface, not a validated reconstruction of the actual ball trajectory.

# 3 System Architecture

The glove is organised into a sensing section on the hand and a controller section near the wrist or forearm. The hand assembly contains the IMU, analog converters and sensor conditioning. A four-wire connection carries power, ground and the I2C data and clock signals to the ESP8266. The controller collects and processes the readings and sends records to a local relay. The relay forwards them to the browser, where stroke detection, feature extraction, classification and simulation take place.

Data flow: sensors → ADC and IMU → ESP8266 processing → Wi-Fi UDP → local relay → browser detector and classifier → 3D rally simulation.

The division of work keeps acquisition close to the sensors while allowing the browser to perform classification and visualisation. Inference is local to the browser; an internet cloud service is not required for the described processing path. A computer running the relay and browser is still required.

# 4 Hardware Design

## 4.1 Components

The NodeMCU ESP8266 provides the controller, I2C interface and Wi-Fi connection. An MPU6500 six-axis IMU measures three axes each of acceleration and angular velocity. It is configured for a 200 Hz sample rate and uses its hardware FIFO to buffer samples between reads.

Five resistive flex sensors are placed along the fingers, and a force-sensitive resistor is placed on the palm. Their resistance changes with bending or applied contact. Voltage-divider circuits convert those changes to voltages that can be measured by two ADS1115 analog-to-digital converters. The IMU and converters share the I2C bus at addresses 0x68, 0x48 and 0x49 respectively.

The ADS1115 is configured for 860 conversions per second; this is a converter setting, not the sampling rate of every sensor. Because channels are interleaved, the project README reports approximately 98 samples per second per channel on the first converter and 196 on the second during streaming, with rates affected by the acquisition loop.

## 4.2 Physical Arrangement and Calibration

Separating the hand and wrist assemblies reduces the need to place the controller directly over the fingers. The hand assembly contains the sensor connections, voltage dividers and decoupling capacitors. Four flexible wires carry 3.3 V, ground, SDA and SCL between the assemblies. The repository wiring diagram shows the intended connections.

Calibration relates raw sensor readings to the user's hand and the glove's mounting position. The viewer supports flat-hand, fingers-up and fist poses, as well as finger identification. Reliable calibration matters because sensor placement, hand size and resistor response can vary. The firmware saves calibration data and checks its integrity; session exports also include calibration information.

![Glove wiring diagram](docs/images/wiring_diagram_v2.png)

Figure 1. Glove wiring and connection between the hand and wrist assemblies.

# 5 Firmware and Communication

## 5.1 Acquisition and Processing

The firmware is written in C++ using PlatformIO. On startup it initialises the I2C devices and can attempt bus recovery if the data line is stuck. During operation, the ESP8266 reads batches from the IMU FIFO and interleaves analog conversions. The FIFO helps preserve the 200 Hz motion stream when the main loop is briefly occupied with other work.

A Mahony orientation filter combines accelerometer and gyroscope measurements to estimate orientation. The firmware uses this estimate in its motion processing, including gravity compensation and hand-frame quantities. Finger readings are smoothed with a One Euro filter, which adapts its smoothing to changes in the signal. These operations improve the usefulness of the data but cannot eliminate sensor noise or long-term orientation drift.

## 5.2 Wireless Data Path

The glove joins a local Wi-Fi network. A WebSocket control connection starts and stops recording, while binary measurement records are sent in paced UDP datagrams. The browser cannot receive UDP directly, so a local Node.js relay receives the packets and forwards them over WebSocket. The application can then record, inspect and process the measurements.

The project README describes a five-minute phone-hotspot test in which the paced UDP configuration lost approximately 0.2% of IMU and ADC records, compared with 6–7% in an earlier WebSocket-recording test. These are observations from that setup, not a guaranteed loss rate on every network. UDP does not guarantee delivery, so gaps remain possible and should be considered when interpreting results.

# 6 Stroke Recognition Method

## 6.1 Event Detection

Continuous sensor data contains idle periods, backswings, strokes and follow-through. The application first identifies candidate events using an energy-like score derived from angular velocity and acceleration. It smooths the score, detects peaks above a threshold and enforces a refractory interval to avoid repeatedly triggering on the same movement. Direction and relative energy are also used to suppress some recovery movements.

A detected event is not automatically a correctly recognised stroke. Missed strokes, extra triggers and recovery movements can all affect the overall user experience, even when the classifier performs well on selected windows.

## 6.2 Features and Classification

For each candidate event, the application extracts 93 features from a window around the detected peak. These include summaries of acceleration and angular velocity, directional and trajectory information, and orientation-related quantities. Two versions use windows ending 160 ms or 320 ms after the peak. Waiting longer gives the classifier more of the movement but delays the prediction.

XGBoost combines decision trees to assign scores to the five classes: forehand drive, backhand drive, smash, push and none. Training and evaluation are performed in Python. Compact model files are then loaded by a TypeScript tree evaluator in the browser. This arrangement avoids a cloud inference request and allows the prediction to feed the local application.

# 7 Application and Simulation

The recorder application provides the interface between the live glove and the user. It receives the relay stream, supports recording sessions and exports sensor data, event information and calibration metadata for later analysis. The repository also includes a sensor viewer and diagnostics for checking the device.

The browser application includes a Three.js table tennis rally simulation. Predicted stroke type and movement information can influence the simulated return, while graphics, sound and scoring provide feedback. The simulation demonstrates an interactive use of the classification pipeline; it should not be interpreted as an instrumented measurement of real ball speed, spin or placement.

# 8 Dataset and Evaluation

The recorded evaluation comprises 19 sets: six shadow-play sets and 13 sets with a ball. The evaluation report lists 157 real stroke windows and 12 idle triggers, giving 169 held-out windows across the five classes. Their class counts are 42 forehand drives, 46 backhand drives, 24 smashes, 45 pushes and 12 none examples. It also reports 37 additional triggers inside stroke sets; the pooled classifier accuracy below is calculated over the selected 169 held-out windows and should not be treated as an end-to-end detection score.

Leave-one-set-out cross-validation was used. In each of 19 folds, one complete set was held out for testing and the remaining sets were used for training. Keeping windows from the same held-out set out of training reduces the leakage that can occur when nearby windows from a recording are randomly split. It does not by itself establish generalisation to new players, equipment or sessions collected in different conditions.

Accuracy is the fraction of evaluated windows assigned the correct class. Macro F1 averages the class-level F1 scores equally, providing another view when class sizes differ. Ball-set accuracy is calculated on the 94 held-out windows from ball-play sets; it is not a separate independent external test.

# 9 Results and Discussion

| Post-peak window | Pooled accuracy | Ball-set accuracy | Macro F1 |
| --- | --- | --- | --- |
| 160 ms | 77.5% | 83.0% | 0.738 |
| 320 ms | 80.5% | 84.0% | 0.765 |

Table 1. Leave-one-set-out results from the project evaluation report, over 169 held-out windows.

The 320 ms model achieved a pooled accuracy three percentage points higher than the 160 ms model in this evaluation. It also needs an additional 160 ms of post-peak data. The window lengths describe data availability after the detected peak; they should not be confused with independently measured complete system latency from physical contact to visible feedback.

For the 320 ms model, the report shows recall of 0.91 for backhand drive, 0.87 for push and 0.58 for smash. Ten of the 24 smash windows were classified as forehand drive, indicating a meaningful confusion between those movements. The none class has only 12 examples, so its measured performance is particularly uncertain. Performance varies across individual held-out sets, several of which contain very few test windows.

![Confusion matrix for the 320 ms model](docs/images/confusion_320.png)

Figure 2. Confusion matrix for the 320 ms post-peak model. Rows represent true classes and columns predicted classes.

The results show that the prototype can distinguish several recorded stroke categories, while also showing where further data collection is needed. The reported classifier results do not include a complete assessment of missed events, false triggers during unrestricted play, comfort, battery life or performance across a wide range of players.

# 10 Limitations and Future Work

The dataset is small and comes from a limited collection of recording sessions. Different players, playing styles, glove fits and sensor placements may change the signals. More recordings should be collected from multiple participants and evaluated with participant-independent and session-independent splits. The event detector should also be assessed separately using missed-stroke and false-trigger rates during continuous play.

The IMU has no magnetometer, so yaw can drift over time. Flex and force sensors require calibration and can vary with mounting and wear. Wireless gaps and sensor noise can affect features, and the current setup requires a local relay and browser. The glove has not been validated as a clinical or injury-prevention device.

Future work could investigate a smaller integrated controller, improved power and enclosure design, haptic feedback, more robust calibration and sensor fusion, and models trained for additional racket sports. A magnetometer or other orientation reference could be evaluated for reducing yaw drift. On-device inference could reduce dependence on the computer, subject to memory, power and accuracy constraints.

# 11 Conclusion

The project combines a sensor glove, ESP8266 firmware, local wireless transport and browser-based machine learning to demonstrate table tennis stroke recognition and interactive feedback. Evaluation on the available held-out recording sets yielded pooled accuracies of 77.5% and 80.5% for the 160 ms and 320 ms post-peak models respectively. The results are promising for a prototype, but the limited dataset, event-detection errors and absence of broader participant testing prevent a claim of general real-world performance. Further data and end-to-end validation are the next steps toward a reliable training tool.

# References

1. Project repository, README.md, firmware, recorder application and hardware wiring diagram. Local project documentation and implementation.
2. Project repository, ml/demo_results/demo_report.txt. Leave-one-set-out dataset and evaluation results.
3. Project repository, ml/README.md and model training and feature extraction scripts. Machine learning pipeline documentation.
4. Texas Instruments, ADS1115 data sheet. Device specifications and converter operation.
5. TDK InvenSense, MPU-6500 product specification. Inertial sensor specifications.
6. Chen, T. and Guestrin, C. “XGBoost: A Scalable Tree Boosting System,” Proceedings of KDD, 2016.
7. Mahony, R., Hamel, T. and Pflimlin, J.-M. “Nonlinear Complementary Filters on the Special Orthogonal Group,” IEEE Transactions on Automatic Control, 2008.
8. Casiez, G., Roussel, N. and Vogel, D. “1€ Filter: A Simple Speed-based Low-pass Filter for Noisy Input in Interactive Systems,” CHI, 2012.
