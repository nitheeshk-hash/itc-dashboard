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
   "id": "ud-mxo13cdtkns",
   "m": 1,
   "marks": 0,
   "title": "Maximum entropy property derivation",
   "goal": "",
   "steps": "Maximum Entropy Property\nComplete step-by-step mathematical derivation for a zero-memory information source\nTheorem\nFor a zero-memory information source with q possible symbols, the entropy cannot exceed log$_{2}$q. The entropy reaches this maximum if and only if all symbols are equally probable.\nTo prove:\nH(S) ≤ log$_{2}$q\nwith equality if and only if p$_{k}$ = 1/q, for k = 1, 2, ..., q.\nStep 1. Define the source and its entropy\nLet the source alphabet be S = {s$_{1}$, s$_{2}$, ..., s$_{q}$} with probabilities P = {p$_{1}$, p$_{2}$, ..., p$_{q}$}. Since these are probabilities:\nΣ$_{k=1}$$^{q}$ p$_{k}$ = 1\nThe entropy is:\nH(S) = −Σ$_{k=1}$$^{q}$ p$_{k}$ log$_{2}$p$_{k}$ = Σ$_{k=1}$$^{q}$ p$_{k}$ log$_{2}$(1/p$_{k}$)\nStep 2. Convert the statement into a non-negative difference\nWe want to prove H(S) ≤ log$_{2}$q. This is equivalent to proving that log$_{2}$q − H(S) ≥ 0. We therefore begin with:\nlog$_{2}$q − H(S)\nStep 3. Substitute the entropy expression\nSubstitute H(S) = Σ p$_{k}$log$_{2}$(1/p$_{k}$):\nlog$_{2}$q − H(S)\n= log$_{2}$q − Σ$_{k=1}$$^{q}$ p$_{k}$log$_{2}$(1/p$_{k}$)\nBecause Σ p$_{k}$ = 1, we can write log$_{2}$q = Σ p$_{k}$log$_{2}$q. Hence:\n= Σ$_{k=1}$$^{q}$ p$_{k}$[log$_{2}$q − log$_{2}$(1/p$_{k}$)]\n= Σ$_{k=1}$$^{q}$ p$_{k}$log$_{2}$[q / (1/p$_{k}$)]\nUsing log a − log b = log(a/b), and simplifying q/(1/p$_{k}$) = qp$_{k}$:\n(1) log$_{2}$q − H(S) = Σ$_{k=1}$$^{q}$ p$_{k}$log$_{2}$(qp$_{k}$)\nStep 4. Use the logarithmic inequality\nFor every x > 0, the following inequality holds:\nln x ≥ 1 − 1/x, equality if and only if x = 1.\nAlso, log$_{2}$x = (log$_{2}$e) ln x. In equation (1), choose x = qp$_{k}$. Then:\nln(qp$_{k}$) ≥ 1 − 1/(qp$_{k}$)\nStep 5. Apply the inequality and simplify\nStarting from equation (1):\nlog$_{2}$q − H(S)\n= (log$_{2}$e) Σ$_{k=1}$$^{q}$ p$_{k}$ln(qp$_{k}$)\n≥ (log$_{2}$e) Σ$_{k=1}$$^{q}$ p$_{k}$[1 − 1/(qp$_{k}$)]\n= (log$_{2}$e)[Σ$_{k=1}$$^{q}$p$_{k}$ − Σ$_{k=1}$$^{q}$1/q]\nNow use the two sums: Σ p$_{k}$ = 1, and Σ$_{k=1}$$^{q}$(1/q) = q(1/q) = 1.\nTherefore:\nlog$_{2}$q − H(S) ≥ (log$_{2}$e)(1 − 1) = 0\nThus log$_{2}$q − H(S) ≥ 0, which gives:\nH(S) ≤ log$_{2}$q\nStep 6. Find the condition for equality\nEquality in the logarithmic inequality ln x ≥ 1 − 1/x occurs only when x = 1. Here x = qp$_{k}$. Therefore, equality requires:\nqp$_{k}$ = 1 ⇒ p$_{k}$ = 1/q\nThis must hold for every k. Hence all q symbols must have equal probability:\np$_{1}$ = p$_{2}$ = ... = p$_{q}$ = 1/q\nStep 7. Verify the maximum value\nWhen p$_{k}$ = 1/q, substitute into the entropy formula:\nH(S) = Σ$_{k=1}$$^{q}$ (1/q) log$_{2}$q\n= (log$_{2}$q) Σ$_{k=1}$$^{q}$(1/q)\n= (log$_{2}$q)(1)\n= log$_{2}$q\nFINAL CONCLUSION\nFor a zero-memory source with q possible symbols:\nH(S) ≤ log$_{2}$q\nThe maximum entropy is H(S)$_{max}$ = log$_{2}$q, if and only if p$_{k}$ = 1/q for every symbol.\nExam reminder: The key steps are (i) start with log$_{2}$q − H(S), (ii) use Σp$_{k}$ = 1, (iii) apply ln x ≥ 1 − 1/x with x = qp$_{k}$, and (iv) use the equality condition x = 1.",
   "result": "",
   "imgs": []
  }
 ],
 "updated": 1797298468507
};
