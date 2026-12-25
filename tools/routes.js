// Replays for tools/campaign.js. Distances are measured in tiles, time in 120 Hz ticks.
// First acts, from the start of each stage to the column where its second act begins.
const first = [
  // Sunken Rescue Yard
  `rs>18 rs>26 r>36.3 rj:47 r:3 rj:77 rs>54 rj:39 r:4 rj:50 r>59 r:30 rj:45 r:4 rj:60 r>65 rj:49 r:3
   rj:104 r>74 r>76 rb:5 rs>81 rj:40 r:3 rj:58 r>87 r>88 rj:46 r:4 rj:48 rja:5 rj:118 r>102 rs>122.5
   :72 ls<120 lj:38 l:3 lj:100 l<112.5 r>114 rj:42 r:3 rj:105 r>126 rj:45 r:3 rj:100 rs>140 :45 j:46 :3
   j:86 :18 lj:15 j:30 :2 j:85 :20 rj:15 j:30 :2 j:85 :20 lj:15 j:30 :2 j:85 :20 rj:15 j:30 :2 j:85 :20
   rj:37 r:3 rj:98 r>144 :20 rj:48 r:3 rj:100 r>166 rs>173 rj:42 r:4 rj:82 :46 :9 rj:46 r:3 rj:44 rja:6
   rj:102 :55 rs>206.5 :96 lj:44 l:3 lj:89 r>217.5`,
  // Duty Canal
  `r>10 rj:34 r:4 rj:110 rs>20 rj:34 r:5 rj:114 rs>35 r>40 rs>46 rj:48 r>49 :42 :183 r>63 :34 r>65
   rj:44 r:3 rj:47 rja:4 rj>81 :90 rj:45 r:5 rj:120 r>93 rs>103 r>108 rs>118 l:6 j:45 :2 j:85 :50 rj:28
   j:12 :3 j:84 :30 j:46 :3 j:84 :25 rs>131 r>132 :90 ls<124 :10 r>138 rs>150 r>151.8 rj:43 r:3 rj:84
   r>163 r>165 rj:48 r:4 rj:48 rja:6 rj:106 :90 r:27 :60 :38 lj:38 l:3 lj:72 :60 lj:45 l:4 lj:74
   r>188.5 rj:44 r:3 rj:110 r>202.5`,
  // Inflatable Fortress
  `r>8 rj:48 r>14 rj:39 r:5 rj:87 rs>22 rj:40 r:4 rj:62 r>29 rs>35 r>38 rj:107 j:44 :3 j:78 rj:47 r:3
   rj:72 r>52 rs>61 rj:47 r:3 rj:90 r>76 rs>90 r>99 :70 j:45 :4 j:90 :25 j:42 :3 lj:88 ls<85 :56 j:44
   :3 j:94 :30 j:40 :4 rj:94 rs>102 :40 l<100 :50 j:43 :3 j:90 :32 j:44 :2 lj:90 ls<85 :35 j:44 :2
   j:100 :35 j:43 :3 rj:110 r>95 rs>109 rj:40 r:4 rj:65 :53 r:47 rj:53 r:4 rj:77 r>124 r>128 rj:46 r:4
   rj:48 rja:5 rj:85 :42 rs>153 rj:42 r:4 rj:117 r>166.5`,
  // Unrecorded Archive
  `rs>14 rj:88 r>26 rs>41 r>46 rs>54 :86 ls<47 lj:35 l:3 lj:63 l<41 l<32 l:8 :60 r>36 rj:40 r:4 rjb:10
   rj:64 r>44 rj:42 r:3 rj:65 rs>54 :70 l<49 ls<35 l<30 :90 rs>44 r>48 rs>59 r>63 rj:40 :42 :280 :42
   r>85 rj:42 r:3 rj:90 r>93 rj:47 r:3 rj:46 rja:8 rj>110 :20 r>114 rj:45 r:3 rj:40 :56 r>121 rj:41 r:4
   rj:106 r>128 rs>136 rs>138.5`,
  // Admission Gates
  `r>8 rj:38 r:3 rj:114 r>18 rs>24 rj:42 r:4 rj:101 r>32 r>36 rs>43 rj:45 r:5 rj:90 r>57 rs>78.6 :30
   j:105 :48 rs>84.5 r>87.3 :25 j:105 :48 rs>95 :80 r>99.7 :96 :204 :60 r>126 rs>134 rj:45 r:4 rj:123
   r>153.5`,
  // Pressure Trench Carnival
  `r>6 rj:43 r:3 rj:45 r>10 rja:10 rj:116 r>17 rj:41 r:4 rj:145 r>28 lj:32 :5 j:100 :38 r>32 rj:42 r:3
   rj:122 r>42 rs>46 rs:70 :44 :630 rs>115 r>119 :53 j:44 :4 rj:25 j:16 :42 rj:34 r>127 :40 rj:45 :3
   rj:45 r>134 :60 j:45 :4 j:65 :60 rj:40 :3 j:42 :61 lj:40 :3 j:42 :61 rj:40 :3 j:42 :61 r>139 :100
   j:44 :4 rj:104 r>146.7 :97 r>154 rj:45 r:4 rj:41 :33 :110 ^27.1 rj:18 j:26 :3 j:69 :48 r>167 rj:45
   r:3 rj:44 rja:6 rj:95 r>184.5`,
];

// Second acts, from there through the boss gate. They continue on the same clock.
const second = [
  // Sunken Rescue Yard
  `r>262.5 r>307.5 r>348.5`,
  // Duty Canal
  `r>247.5 r>292.5 r>335`,
  // Inflatable Fortress
  `r>211.5 r>256.5 r>298`,
  // Unrecorded Archive
  `r>183.5 r>228.5 r>272`,
  // Admission Gates
  `r>198.5 r>243.5 r>282`,
  // Pressure Trench Carnival
  `r>229.5 r>274.5 r>319.5 r>337`,
];
module.exports = first.map((path, i) => path + ' ' + second[i]);
module.exports.second = second;
