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
  }
 ],
 "equations": [],
 "derivations": [
  {
   "id": "ud-mxo0ra64301",
   "m": 1,
   "marks": 0,
   "title": "Maximum Entropy Property (Extremal Property)",
   "goal": "For a zero-memory source with $q$ possible symbols, show that $H(S) \\le \\log_2 q$, with equality if and only if all symbols are equally probable ($p_k = 1/q$).",
   "steps": "Let the source alphabet be $S=\\{s_1,s_2,\\dots,s_q\\}$ with probabilities $P=\\{p_1,p_2,\\dots,p_q\\}$. Since these are probabilities:\n$$\\sum_{k=1}^{q} p_k = 1$$\nThe entropy of the source is:\n$$H(S) = -\\sum_{k=1}^{q} p_k\\log_2 p_k = \\sum_{k=1}^{q} p_k\\log_2\\frac{1}{p_k}$$\nProving $H(S)\\le\\log_2 q$ is the same as proving $\\log_2 q - H(S) \\ge 0$. So we start with the difference $\\log_2 q - H(S)$.\nSubstitute the entropy expression:\n$$\\log_2 q - H(S) = \\log_2 q - \\sum_{k=1}^{q} p_k\\log_2\\frac{1}{p_k}$$\nBecause $\\sum p_k = 1$, we can write $\\log_2 q = \\sum_{k=1}^{q} p_k\\log_2 q$. Hence:\n$$\\log_2 q - H(S) = \\sum_{k=1}^{q} p_k\\left[\\log_2 q - \\log_2\\frac{1}{p_k}\\right] = \\sum_{k=1}^{q} p_k\\log_2\\frac{q}{1/p_k}$$\nUsing $\\log a - \\log b = \\log(a/b)$ and simplifying $q/(1/p_k) = q p_k$, we get equation (1):\n$$\\log_2 q - H(S) = \\sum_{k=1}^{q} p_k\\log_2(q p_k) \\qquad (1)$$\nUse the logarithmic inequality: for every $x>0$, $\\ln x \\ge 1 - \\dfrac{1}{x}$, with equality if and only if $x = 1$.\nAlso $\\log_2 x = (\\log_2 e)\\ln x$. In equation (1) choose $x = q p_k$. Then:\n$$\\ln(q p_k) \\ge 1 - \\frac{1}{q p_k}$$\nApply this inequality to equation (1) and simplify:\n$$\\begin{aligned}\\log_2 q - H(S) &= (\\log_2 e)\\sum_{k=1}^{q} p_k\\ln(q p_k)\\\\ &\\ge (\\log_2 e)\\sum_{k=1}^{q} p_k\\left[1 - \\frac{1}{q p_k}\\right]\\\\ &= (\\log_2 e)\\left[\\sum_{k=1}^{q} p_k - \\sum_{k=1}^{q}\\frac{1}{q}\\right]\\end{aligned}$$\nNow use the two sums: $\\sum p_k = 1$ and $\\sum_{k=1}^{q}\\frac{1}{q} = q\\cdot\\frac{1}{q} = 1$. Therefore:\n$$\\log_2 q - H(S) \\ge (\\log_2 e)(1 - 1) = 0 \\;\\Rightarrow\\; H(S) \\le \\log_2 q$$\nCondition for equality: $\\ln x \\ge 1 - 1/x$ becomes an equality only when $x = 1$. Here $x = q p_k$, so equality needs:\n$$q p_k = 1 \\;\\Rightarrow\\; p_k = \\frac{1}{q}$$\nThis must hold for every $k$, so all $q$ symbols must be equally probable: $p_1 = p_2 = \\dots = p_q = 1/q$.\nVerify the maximum value: put $p_k = 1/q$ into the entropy formula:\n$$H(S) = \\sum_{k=1}^{q}\\frac{1}{q}\\log_2 q = (\\log_2 q)\\sum_{k=1}^{q}\\frac{1}{q} = (\\log_2 q)(1) = \\log_2 q$$\nConclusion: the maximum entropy is $H(S)_{\\max} = \\log_2 q$, reached if and only if $p_k = 1/q$ for every symbol.\nExam reminder — the key steps are: (i) start with $\\log_2 q - H(S)$, (ii) use $\\sum p_k = 1$, (iii) apply $\\ln x \\ge 1 - 1/x$ with $x = q p_k$, and (iv) use the equality condition $x = 1$.",
   "result": "H(S) \\le \\log_2 q, \\quad H(S)_{\\max} = \\log_2 q \\iff p_k = \\tfrac{1}{q}",
   "imgs": []
  }
 ],
 "updated": 1797298048677
};
