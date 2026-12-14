/* Faculty-added content for the EC600C dashboard — written by the 'Add Content' page. */
window.USER_CONTENT = {
 "questions": [
  {
   "id": "u-mxn9zdvvjfz",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "A certain source has eight symbols that are produced in blocks of 3 at a rate of 1000 blocks/sec. The first symbol in each block is always the same. The remaining 2 are filled by any of the eight symbols with equal probability. What is the entropy rate?",
   "hints": [
    "entropy",
    "inforate"
   ],
   "hintTex": [],
   "tip": "",
   "ans": "",
   "img": "",
   "ansImg": ""
  },
  {
   "id": "u-mxnajkqbcpv",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "An analog signal is band limited to B Hz, sampled at the Nyquist rate, and the samples are quantized into 4-levels. The quantization levels Q1, Q2, Q3, and Q4 (messages) are assumed independent and occur with probs.",
   "hints": [
    "entropy",
    "inforate"
   ],
   "hintTex": [],
   "tip": "",
   "ans": "",
   "img": "",
   "ansImg": "",
   "date": "2026-12-14"
  },
  {
   "id": "u-mxnakncv2bf",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "Calculate the entropy rate of a conventional telegraph source with dash twice as long as a dot and half as probable. The dot lasts for 0.2ms and the same interval exists for the pause between the symbols.",
   "hints": [
    "entropy",
    "binent"
   ],
   "hintTex": [],
   "tip": "",
   "ans": "",
   "img": "",
   "ansImg": "",
   "date": "2026-12-14"
  },
  {
   "id": "u-dpp1215-1",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "A fair die is rolled once. Find the information conveyed by the messages (a) \"the outcome is 6\" and (b) \"the outcome is an even number\". Express (a) in both bits and nats.",
   "hints": [
    "selfinfo"
   ],
   "hintTex": [],
   "tip": "Find the probability of each message first, then use I = log(1/p).",
   "ans": "(a) $p=\\frac16$, so $I=\\log_2 6=2.585$ bits $=\\ln 6=1.792$ nats.\n(b) $p=\\frac36=\\frac12$, so $I=\\log_2 2=1$ bit.\nThe less likely message (a) carries more information.",
   "img": "",
   "ansImg": "",
   "date": "2026-12-15"
  },
  {
   "id": "u-dpp1215-2",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "Can an instantaneous binary code be built with codeword lengths (a) 1, 2, 3, 3, 4 and (b) 1, 2, 3, 4, 4? If yes, give one such code.",
   "hints": [
    "kraft"
   ],
   "hintTex": [],
   "tip": "Check Kraft's inequality for each set of lengths.",
   "ans": "(a) $\\sum 2^{-l_k}=\\frac12+\\frac14+\\frac18+\\frac18+\\frac1{16}=1.0625>1$, so NO instantaneous code exists.\n(b) $\\sum 2^{-l_k}=\\frac12+\\frac14+\\frac18+\\frac1{16}+\\frac1{16}=1\\le1$, so YES. Example: 0, 10, 110, 1110, 1111.",
   "img": "",
   "ansImg": "",
   "date": "2026-12-15"
  },
  {
   "id": "u-dpp1215-3",
   "m": 1,
   "part": "A",
   "marks": 3,
   "type": "numerical",
   "q": "A source emits six symbols with probabilities 0.3, 0.25, 0.15, 0.12, 0.1 and 0.08. Find the entropy of the source, its maximum possible entropy and the source redundancy.",
   "hints": [
    "entropy",
    "entbounds"
   ],
   "hintTex": [],
   "tip": "Maximum entropy happens when all 6 symbols are equally likely.",
   "ans": "$H(X)=-\\sum p_k\\log_2 p_k=2.422$ bits/symbol.\n$H_{max}=\\log_2 6=2.585$ bits/symbol.\nRedundancy $=1-\\frac{H}{H_{max}}=1-\\frac{2.422}{2.585}=0.063$, i.e. about $6.3\\%$.",
   "img": "",
   "ansImg": "",
   "date": "2026-12-15"
  },
  {
   "id": "u-dpp1215-4",
   "m": 1,
   "part": "B",
   "marks": 8,
   "type": "numerical",
   "q": "For the same source (probabilities 0.3, 0.25, 0.15, 0.12, 0.1, 0.08), construct a binary Huffman code. Find the average codeword length, the coding efficiency and the redundancy. Verify that the code satisfies Kraft's inequality.",
   "hints": [
    "avglen",
    "efficiency",
    "kraft",
    "entropy"
   ],
   "hintTex": [],
   "tip": "Keep combining the two smallest probabilities: 0.08 + 0.1 first.",
   "ans": "Merging steps: 0.08+0.1=0.18; 0.12+0.15=0.27; 0.18+0.25=0.43; 0.27+0.3=0.57; 0.43+0.57=1.\nCodes: 0.3 → 00, 0.25 → 10, 0.15 → 010, 0.12 → 011, 0.1 → 110, 0.08 → 111.\n$\\bar L=0.3(2)+0.25(2)+0.15(3)+0.12(3)+0.1(3)+0.08(3)=2.45$ bits/symbol.\n$\\eta=\\frac{H}{\\bar L}=\\frac{2.422}{2.45}=98.9\\%$, redundancy $=1.1\\%$.\nKraft: $2(2^{-2})+4(2^{-3})=0.5+0.5=1\\le1$ ✓",
   "img": "",
   "ansImg": "",
   "date": "2026-12-15"
  },
  {
   "id": "u-dpp1215-5",
   "m": 1,
   "part": "B",
   "marks": 6,
   "type": "numerical",
   "q": "A binary source with $P(x_1)=P(x_2)=0.5$ is connected to a channel with $P(Y|X)=\\begin{bmatrix}0.9&0.1\\\\0.2&0.8\\end{bmatrix}$. Find $P(Y)$, $H(X)$, $H(Y)$, $H(X,Y)$, $H(Y|X)$, $H(X|Y)$ and $I(X;Y)$.",
   "hints": [
    "marginal",
    "jointent",
    "chainrule",
    "mutinfo",
    "entropy"
   ],
   "hintTex": [],
   "tip": "Build the joint matrix P(X,Y) by multiplying each row by p(xᵢ), then use the chain rule.",
   "ans": "Joint matrix $P(X,Y)=\\begin{bmatrix}0.45&0.05\\\\0.1&0.4\\end{bmatrix}$, so $P(Y)=[0.55\\ \\ 0.45]$.\n$H(X)=1$ bit, $H(Y)=0.993$ bits, $H(X,Y)=1.595$ bits.\n$H(Y|X)=H(X,Y)-H(X)=0.595$ bits.\n$H(X|Y)=H(X,Y)-H(Y)=0.603$ bits.\n$I(X;Y)=H(X)-H(X|Y)=0.397$ bits.",
   "img": "",
   "ansImg": "",
   "date": "2026-12-15"
  }
 ],
 "equations": [],
 "updated": 1797254071687
};
