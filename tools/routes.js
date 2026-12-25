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
  `r>227 r>229.6 rj:30 rs>235 rj:45 r:3 rj:40 r>241.5 rs>247 rs:40 :305 r>254.6 rs:20 r>260 rs:30 r>276 rs>281
   r>285.8 :60 :60 rj:35 r>294 :110 r>296 :260 rj:26 r>303.3 rj:40 r>307 rs:10 :100 d:40 :35 d:50 :20 j:60
   :20 d:60 j:40 r>346 r>354`,
  // Duty Canal
  `r>222 rj:60 r>232.5 ra:4 r>238 r>239.6 rj:20 rja:4 rj:20 r:4 rj:30 rs>247 rj:40 r>252.3 ^17 r>256
   r>258 rj:30 r>262.5 ^12.5 r>266 r>267 r>268.5 rj:30 r>270.6 ^7.5 r>276 r>277 r>281 r>283 :60 rs>291
   r>293.3 :120 r>298 r>305 r>309 rj:30 r>313.5 ^25 l<310 lj:40 l:4 lj:30 l<302 ^17 rj:20 r>309 rj:40
   r>313 r>314.6 ^11 r>317.5 r>334 rj:40 r:4 rj:50 r>345 r>358 r>364`,
  // Inflatable Fortress
  `r>169 rj:44 r:3 rj:3 :70 ^11.44 :62 rj:40 r:16 :136 rj:42 r:22 :40 r:22 :54 r>183.6 r>185 :88 r>186 rj:36
   r>189.4 :10 r>191 rj:44 r:34 rj:110 r>202 r>206.6 l:14 :110 r>209.4 r:20 :60 l<209.6 :60 r>215.4 rj:28
   r:14 :60 ^36.22 :70 :60 r>221 :50 r>221.4 rj:44 r>226.4 :20 r>227.6 rj:44 r:4 rj:12 r>234.3 :44 rj:44 r:6
   :56 r>238.5 rj:44 r:6 :60 rj:50 :40 :170 lj:44 :60 :56 l<241.4 lj:44 l<237 :60 l<234.2 l<232.4 l<229.8
   lj:40 l<224 l<223.6 ^18.4 l<220 :20 l<217.4 ^12 r>218 rj>224.6 :70 r>225.8 rj>236 r>236.4 rj:44 r:3 rj:60
   r>244 rj:44 r:3 rj:50 r>249.6 l:16 :60 r>250.6 rj:32 :50 >269.5 j>271 >280 d>281.6 :130 r>298`,
  // Unrecorded Archive
  `r>152 rs>177 r>194.4 ra>198 rs>204.2 ra>208 rs>213 r>238 rs>241 r>250.8 rj:45 r>259 r>264 r>272.8
   rj:45 r>284 rs>306`,
  // Admission Gates
  `rs>170 r>177 ^28.9 r>183.6 rs>193.4 ^14 rj:30 r>198 rs>206.2 :60 r>207.6 :110 rs>213 rs>218.5 :220
   r>221.8 rj:42 r:3 rj>230.4 l:20 :80 r>232.3 ^20 rj:24 r>244.4 rs>253.6 ^20.6 r>284 r>288.6 r>295`,
  // Pressure Trench Carnival
  `r>191 :20 rs>199.6 :50 rs>208 rj:30 r>212.6 :235 rs>222 r>231.6 rj:20 r>234.4 :125 rj:20 r>238 rj:22 r>240.6 :60 rj:25 r>243.6 :110 rj:25 r>246.6 :5 rj:25 r>250 :195 rj:30 r>256 :60 r>261.5 r>264 :160 r>282.4 rj:22 r>285.8 rj:22 r>292.4 r>299.6 rj:18 r>303 rj:18 r>306.8 rj:20 r>317 r>318.4 :150 r>328 :540 rj:20 r>331.4 :660 rj:24 r>342 :60 r>347`,
];
module.exports = first.map((path, i) => path + ' ' + second[i]);
module.exports.second = second;
