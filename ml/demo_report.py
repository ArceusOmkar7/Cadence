"""Demo numbers: dataset counts, per-fold train/test sizes and accuracy, per-class precision/recall/F1, confusion matrices.
Same protocol as final.py (leave-one-set-out, 3 seeds). Run: .venv/Scripts/python demo_report.py
Writes demo_results/demo_report.txt, demo_results/folds.csv, demo_results/confusion_<post>.png"""
import os, numpy as np, pandas as pd
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from xgboost import XGBClassifier
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support, f1_score
from sklearn.utils.class_weight import compute_sample_weight
import exp3 as E

CL, CI, M = E.CL, E.CI, E.M
os.makedirs("demo_results", exist_ok=True)
out = []
def P_(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); out.append(s)

ev_all = M.index[E.EV]
P_("DATASET")
P_(f"  recording sets: {M.set.nunique()} ({M[M.session == 'shadow'].set.nunique()} shadow, {M[M.session == 'ball'].set.nunique()} with ball)")
P_(f"  real strokes (live-detector windows): {int((E.EV & (M.label != 'none')).sum())}, idle triggers: {int((E.EV & (M.label == 'none')).sum())}, extra triggers inside stroke sets: {int(E.UNM.sum())}")
P_("  strokes per class: " + ", ".join(f"{c} {int((M.loc[ev_all, 'label'] == c).sum())}" for c in CL))
P_(f"  total training windows incl. offline jitter copies: {int(E.rows(dict(post=160, unm_w=0.1)).sum())}")

for post in (160, 320):
    cfg = dict(post=post, unm_w=0.1, seeds=3)
    X = E.feats(post); cols = list(X.columns); tr_all = E.rows(cfg)
    P = {}; folds = []
    for s in sorted(M.set.unique()):
        te = (M.set == s) & (E.EV | E.UNM)
        if not te.any(): continue
        tr = tr_all & (M.set != s)
        y = M.loc[tr, "label"].replace({"unmatched": "none"}).map(CI).to_numpy()
        w = compute_sample_weight("balanced", y) * np.where(E.UNM[tr].to_numpy(), 0.1, 1.0)
        ptr = pte = 0
        for seed in range(3):
            m = XGBClassifier(**E.XGBP, objective="multi:softprob", num_class=5, tree_method="hist", random_state=seed, n_jobs=3, verbosity=0)
            m.fit(X.loc[tr, cols], y, sample_weight=w)
            ptr = ptr + m.predict_proba(X.loc[tr, cols]) / 3; pte = pte + m.predict_proba(X.loc[te, cols]) / 3
        for i, p in zip(M.index[te], pte): P[i] = p
        ev_te = te & E.EV
        yt = M.loc[ev_te, "label"].map(CI).to_numpy(); yp = np.array([P[i].argmax() for i in M.index[ev_te]])
        folds.append(dict(held_out_set=s, session=M.session[te].iloc[0], train_windows=int(tr.sum()), test_windows=int(ev_te.sum()),
                          train_acc=float(np.mean(ptr.argmax(1) == y)), test_acc=float(np.mean(yp == yt)) if len(yt) else np.nan))
    F = pd.DataFrame(folds); F.to_csv(f"demo_results/folds_{post}.csv", index=False)
    ev = [i for i in ev_all if i in P]
    y = M.loc[ev, "label"].map(CI).to_numpy(); pr = np.array([P[i] for i in ev]); yp = pr.argmax(1)
    P_(f"\n================ MODEL: window ends {post} ms after the detector peak ================")
    P_("TRAIN / TEST SPLIT: leave-one-set-out cross-validation (each fold trains on all other sets, tests on the held-out set; no window of a test set is ever seen in training)")
    P_(f"  folds: {len(F)}; avg train windows {F.train_windows.mean():.0f}; avg test windows {F.test_windows.mean():.1f}")
    P_(f"  mean TRAIN accuracy {F.train_acc.mean():.3f} | mean TEST accuracy {F.test_acc.mean():.3f} (per-fold average)")
    P_(f"  pooled TEST accuracy over all {len(y)} held-out windows: {np.mean(yp == y):.3f}")
    P_(f"  macro F1 {f1_score(y, yp, average='macro', labels=range(5)):.3f}; weighted F1 {f1_score(y, yp, average='weighted', labels=range(5)):.3f}")
    for s in ("shadow", "ball"):
        k = M.loc[ev, "session"].to_numpy() == s; P_(f"  {s:6s}: test accuracy {np.mean(yp[k] == y[k]):.3f} (n={k.sum()})")
    pp, rr, ff, ss = precision_recall_fscore_support(y, yp, labels=range(5), zero_division=0)
    P_("\nPER-CLASS (test)\n  class            precision  recall  f1     support")
    for k in range(5): P_(f"  {CL[k]:<16} {pp[k]:.2f}       {rr[k]:.2f}    {ff[k]:.2f}   {ss[k]}")
    cm = confusion_matrix(y, yp, labels=range(5))
    P_("\nCONFUSION MATRIX (rows true, cols predicted)\n" + pd.DataFrame(cm, index=CL, columns=[c[:8] for c in CL]).to_string())
    P_("\nPER-FOLD\n" + F.round(3).to_string(index=False))
    fig, ax = plt.subplots(figsize=(6.2, 5.2)); cmn = cm / cm.sum(1, keepdims=True)
    im = ax.imshow(cmn, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(5), [c.replace("_", "\n") for c in CL], fontsize=8); ax.set_yticks(range(5), CL, fontsize=8)
    for a in range(5):
        for b in range(5): ax.text(b, a, f"{cm[a, b]}\n{cmn[a, b]:.0%}", ha="center", va="center", fontsize=8, color="white" if cmn[a, b] > 0.5 else "black")
    ax.set_xlabel("predicted"); ax.set_ylabel("true"); ax.set_title(f"Stroke classifier, held-out sets (window +{post} ms)\naccuracy {np.mean(yp == y):.1%}")
    fig.tight_layout(); fig.savefig(f"demo_results/confusion_{post}.png", dpi=150); plt.close(fig)
open("demo_results/demo_report.txt", "w").write("\n".join(out))
