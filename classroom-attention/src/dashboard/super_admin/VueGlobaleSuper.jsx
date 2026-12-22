import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  School,
  Users,
  Cpu,
  AlertTriangle,
  MapPin,
  BarChart3,
  Plus,
  ArrowUpRight,
  X,
  Building2,
  Globe,
  TrendingUp,
  Award,
  CheckCircle2,
  WifiOff,
  Link2,
  Upload
} from "lucide-react";
import "./VueGlobaleSuper.css";

// SVG Map data for Tunisia governorates with accurate coordinates matching design reference
const TUNISIA_MAP_PATHS = [
  { n: "Sfax", d: "M227.6 203.6L225.2 205.6L219.3 203.0L220.8 201.8L227.9 201.8L227.6 203.6ZM239.0 194.5L240.5 196.1L240.1 197.1L234.1 199.8L229.8 202.3L229.2 201.0L232.2 197.3L232.3 195.1L235.4 195.8L235.0 193.2L237.3 189.8L240.1 190.6L238.1 193.8L239.0 194.5ZM221.9 169.9L222.1 174.3L220.1 177.0L217.7 178.2L216.0 180.3L216.5 182.0L216.1 186.6L212.3 189.9L213.3 192.5L209.6 194.7L207.6 196.9L204.9 201.4L202.9 203.4L198.1 205.2L197.1 208.2L196.5 211.9L194.1 213.6L188.3 214.5L186.1 215.7L182.9 221.4L179.8 222.2L177.2 222.1L175.2 224.8L167.1 228.9L165.6 230.6L164.8 233.0L161.3 239.7L159.9 240.6L157.7 239.6L157.4 241.6L154.9 241.8L149.3 237.1L145.2 237.6L142.5 236.7L141.1 235.0L143.9 235.7L144.0 233.2L141.3 229.7L143.0 227.4L148.6 225.1L153.6 221.4L156.5 221.1L158.3 219.3L161.2 217.7L162.8 213.5L162.1 212.2L157.0 209.7L148.9 208.6L147.9 206.3L148.0 204.4L150.0 199.7L157.1 187.8L161.8 176.8L163.5 174.0L166.7 170.2L169.2 167.9L172.8 166.6L179.9 167.7L183.1 169.5L184.8 169.3L191.7 165.9L193.9 164.0L194.6 161.5L197.3 158.9L202.9 160.5L204.8 159.6L206.4 156.6L208.5 158.7L210.4 165.2L213.0 165.4L214.0 164.0L216.2 165.9L218.0 168.9L221.9 169.9Z" },
  { n: "Médenine", d: "M218.3 260.7L222.3 264.8L225.9 266.8L226.7 267.9L220.9 273.3L219.2 273.5L218.5 275.9L216.4 278.9L214.9 279.2L215.2 276.6L214.1 274.9L210.8 273.2L209.2 275.6L206.5 274.7L205.7 269.5L206.8 267.3L206.0 261.9L208.4 260.9L213.5 262.0L216.3 262.1L218.3 260.7ZM154.3 324.0L155.4 320.8L155.4 315.1L154.4 313.8L148.3 312.5L143.4 307.6L147.4 307.8L151.2 306.8L154.7 307.0L163.6 304.6L170.9 298.5L177.1 296.3L183.4 285.9L187.3 280.9L188.8 279.8L190.7 280.1L195.1 279.4L199.8 278.0L205.1 275.4L206.6 278.0L206.4 283.2L203.6 285.3L202.6 287.6L205.4 292.3L209.4 292.1L214.2 289.1L217.5 287.8L218.9 285.2L217.2 282.0L219.1 280.5L220.6 281.1L221.7 279.9L227.0 282.5L230.1 286.9L230.7 291.4L229.1 294.1L230.5 298.7L230.0 300.9L231.9 300.3L234.4 303.3L242.3 306.6L241.5 307.1L235.2 305.2L232.1 304.9L231.4 307.3L234.1 310.1L235.2 312.4L239.4 311.8L242.1 312.4L247.6 314.2L250.4 314.2L251.0 312.4L248.0 310.7L246.1 308.6L251.9 312.5L256.0 314.2L256.1 317.7L254.5 324.9L254.5 330.3L253.4 335.5L254.0 343.4L253.3 351.4L253.4 355.6L254.8 358.5L259.2 362.6L260.8 365.3L261.1 368.5L260.0 370.9L258.0 372.9L253.5 376.0L236.9 384.4L240.9 376.5L245.5 372.5L249.4 370.8L251.7 369.1L252.5 366.8L248.6 366.6L231.4 353.0L231.7 348.5L231.3 341.9L232.8 336.0L232.3 334.2L227.1 330.2L226.0 328.7L225.1 325.1L224.0 324.0L206.2 316.0L201.9 315.4L198.9 313.2L200.5 312.2L201.4 310.1L200.6 309.3L195.6 310.0L192.3 309.9L181.2 315.1L173.6 318.9L168.2 318.6L164.9 322.2L159.8 323.8L154.3 324.0Z" },
  { n: "Tozeur", d: "M14.0 298.2L13.1 295.0L4.4 279.3L3.3 273.4L1.5 269.8L0.0 261.4L1.4 253.8L1.7 248.2L2.6 246.2L9.9 238.3L12.4 237.2L16.4 236.6L19.0 233.8L21.4 224.8L22.7 222.2L25.2 220.4L30.7 218.1L33.3 216.3L39.8 213.1L40.6 215.5L39.6 220.5L42.4 223.6L41.8 224.3L37.9 225.1L35.7 227.8L35.2 229.9L39.8 233.0L41.5 234.7L43.6 238.1L51.5 240.6L54.3 243.3L55.6 246.9L69.5 246.2L75.3 247.1L70.2 256.2L66.7 260.5L27.4 291.7L14.0 298.2Z" },
  { n: "Manubah", d: "M170.2 16.1L170.2 17.5L167.6 20.1L168.1 23.9L170.5 27.7L173.3 30.5L176.3 32.0L177.7 34.0L168.9 37.1L161.4 41.3L157.1 43.4L158.9 46.3L160.8 48.1L160.7 49.6L157.7 52.7L155.6 53.7L153.7 52.7L151.1 57.6L148.6 58.8L145.5 53.8L142.8 47.6L137.1 45.9L129.9 39.2L132.3 37.1L137.6 34.7L140.8 34.0L145.4 29.5L150.0 29.8L153.3 31.3L156.3 31.0L161.1 20.9L163.8 17.6L167.0 17.2L170.2 16.1Z" },
  { n: "Béja", d: "M129.9 39.2L137.1 45.9L142.8 47.6L145.5 53.8L148.6 58.8L145.0 61.8L141.8 66.6L141.0 68.5L137.3 68.9L131.3 71.4L128.2 69.3L125.5 68.3L120.1 68.8L118.1 70.8L115.7 75.2L114.4 75.2L109.3 72.4L103.4 73.9L101.9 73.0L96.9 68.2L98.7 66.5L98.9 63.6L100.7 61.1L100.3 58.9L97.3 51.8L97.5 45.9L95.6 44.5L92.1 43.9L90.9 42.8L92.1 38.9L94.8 36.5L93.3 33.4L91.0 30.8L91.1 29.3L92.9 28.5L89.8 25.0L93.6 21.1L95.4 17.5L98.5 14.8L101.0 13.7L101.2 16.7L100.7 20.5L102.0 22.7L105.8 22.6L107.9 24.4L108.8 26.9L111.7 33.3L113.7 35.2L117.1 36.6L118.7 38.3L117.6 42.8L118.9 46.5L120.6 47.2L122.3 46.5L128.1 40.3L129.9 39.2Z" },
  { n: "Ben Arous", d: "M155.6 53.7L157.7 52.7L160.7 49.6L164.2 49.7L165.8 47.9L170.2 47.0L171.8 45.5L172.7 41.7L173.8 39.8L176.8 44.9L179.0 46.2L182.8 46.3L181.4 51.5L179.1 56.1L179.4 59.3L178.4 66.0L175.9 66.5L173.4 68.1L171.6 65.1L164.0 58.6L159.8 57.0L158.6 57.4L156.9 56.0L155.6 53.7Z" },
  { n: "Bizerte", d: "M129.9 39.2L128.1 40.3L122.3 46.5L120.6 47.2L118.9 46.5L117.6 42.8L118.7 38.3L117.1 36.6L113.7 35.2L111.7 33.3L108.8 26.9L107.9 24.4L105.8 22.6L102.0 22.7L100.7 20.5L101.2 16.7L101.0 13.7L106.6 11.3L109.0 8.6L117.0 8.5L119.3 7.6L121.6 5.4L123.0 6.1L126.2 5.2L129.7 2.8L132.0 3.3L136.6 0.8L141.3 0.0L143.1 1.1L148.2 1.2L148.4 5.6L144.3 8.1L143.0 10.0L145.3 14.4L148.4 15.0L151.0 13.6L152.3 9.9L148.4 8.4L145.9 8.4L149.7 6.1L155.7 7.4L160.0 5.8L161.5 7.4L165.7 8.0L167.7 9.8L172.3 11.4L173.5 12.3L169.8 13.9L169.4 12.6L165.8 12.9L164.7 13.9L166.8 15.8L169.8 15.4L170.2 16.1L167.0 17.2L163.8 17.6L161.1 20.9L156.3 31.0L153.3 31.3L150.0 29.8L145.4 29.5L140.8 34.0L137.6 34.7L132.3 37.1L129.9 39.2Z" },
  { n: "Jendouba", d: "M56.6 75.1L56.9 70.9L56.3 68.1L53.0 66.5L47.7 65.8L45.2 64.8L45.4 62.1L48.6 59.3L52.5 57.8L60.0 53.4L62.7 49.2L63.3 46.6L59.9 43.9L62.2 41.7L66.9 41.6L73.2 39.5L74.4 37.8L72.3 34.6L71.9 30.9L77.4 28.7L84.1 28.4L89.8 25.0L92.9 28.5L91.1 29.3L91.0 30.8L93.3 33.4L94.8 36.5L92.1 38.9L90.9 42.8L92.1 43.9L95.6 44.5L97.5 45.9L97.3 51.8L100.3 58.9L100.7 61.1L98.9 63.6L98.7 66.5L96.9 68.2L94.9 67.8L91.1 69.0L85.8 70.8L71.1 71.5L68.2 72.5L62.7 75.3L56.6 75.1Z" },
  { n: "Nabeul", d: "M178.4 66.0L179.4 59.3L179.1 56.1L181.4 51.5L182.8 46.3L184.0 46.3L188.9 44.2L190.1 42.9L191.8 35.9L194.1 34.7L197.0 34.8L201.9 33.3L204.9 31.1L207.7 27.7L211.1 24.8L211.4 22.3L213.2 20.9L216.3 20.5L218.6 18.7L221.0 18.9L221.5 20.2L220.9 23.5L223.4 28.1L223.9 31.1L226.5 34.7L225.4 37.2L222.9 38.2L219.6 41.2L215.4 48.4L211.2 56.5L208.1 64.8L206.5 66.9L201.5 68.4L195.6 71.8L193.5 71.3L191.4 72.9L190.1 75.0L188.9 73.1L186.5 74.1L183.8 73.3L180.0 74.0L178.9 73.5L178.4 71.3L178.4 66.0Z" },
  { n: "Tunis", d: "M160.7 49.6L160.8 48.1L158.9 46.3L157.1 43.4L161.4 41.3L168.9 37.1L177.7 34.0L178.3 34.9L176.1 38.8L174.6 39.5L173.7 37.4L170.6 38.2L168.8 41.3L172.7 41.7L171.8 45.5L170.2 47.0L165.8 47.9L164.2 49.7L160.7 49.6Z" },
  { n: "Le Kef", d: "M54.5 130.9L53.2 126.1L50.3 121.0L49.3 115.2L49.7 109.1L51.3 103.5L51.5 99.3L52.9 93.7L54.2 91.1L53.3 86.8L53.6 83.7L56.6 75.1L62.7 75.3L68.2 72.5L71.1 71.5L85.8 70.8L91.1 69.0L93.9 73.4L94.7 76.4L93.8 79.5L97.8 86.5L97.9 91.4L99.2 92.9L102.9 94.9L105.4 98.8L105.0 102.2L104.0 105.3L101.6 108.3L100.4 111.9L98.2 113.7L97.5 115.5L97.2 121.9L96.3 124.8L93.3 124.6L82.6 120.1L77.6 118.6L75.8 119.1L73.4 121.3L72.4 126.6L71.5 128.9L66.7 128.6L64.0 127.2L61.6 127.6L58.2 130.2L54.5 130.9Z" },
  { n: "Kassérine", d: "M49.8 197.6L50.4 195.9L49.3 188.2L49.2 185.4L51.4 178.5L53.4 170.2L56.4 167.0L60.8 159.7L58.7 158.1L53.7 156.1L52.3 153.4L52.1 147.5L52.8 144.8L55.0 139.4L54.5 130.9L58.2 130.2L61.6 127.6L64.0 127.2L66.7 128.6L71.5 128.9L72.4 126.6L73.4 121.3L75.8 119.1L77.6 118.6L82.6 120.1L93.3 124.6L96.3 124.8L101.3 131.6L104.1 131.2L107.5 133.1L108.7 135.6L111.0 136.3L115.0 138.7L116.5 141.6L116.1 144.1L114.0 146.6L110.7 148.9L109.5 151.9L106.7 154.8L105.4 159.2L106.6 160.6L111.2 162.1L112.6 163.2L112.1 167.8L113.1 174.2L110.8 175.9L105.2 178.2L103.2 177.9L97.9 185.4L99.9 187.8L99.4 188.3L84.0 197.1L81.0 198.5L77.6 199.1L70.0 203.2L69.2 205.6L67.8 205.3L62.6 202.1L55.7 199.8L52.8 198.0L49.8 197.6Z" },
  { n: "Gabès", d: "M159.9 240.6L160.7 248.2L162.5 255.0L163.9 257.8L169.8 266.1L171.4 267.1L180.6 276.0L182.9 277.5L188.8 279.8L187.3 280.9L183.4 285.9L177.1 296.3L170.9 298.5L163.6 304.6L154.7 307.0L151.2 306.8L147.4 307.8L143.4 307.6L139.9 303.8L136.5 297.8L131.4 293.2L131.3 290.8L133.6 286.2L132.7 284.5L129.6 281.4L127.3 281.2L124.8 277.8L120.0 275.2L116.7 269.4L115.0 265.8L113.2 260.3L112.7 256.9L113.0 250.6L113.8 249.0L118.7 244.6L114.1 240.8L113.1 238.5L118.2 236.5L126.5 237.2L131.4 234.8L134.1 232.7L137.8 231.7L139.6 232.8L141.1 235.0L142.5 236.7L145.2 237.6L149.3 237.1L154.9 241.8L157.4 241.6L157.7 239.6L159.9 240.6Z" },
  { n: "Gafsa", d: "M131.4 234.8L126.5 237.2L118.2 236.5L113.1 238.5L104.7 239.8L102.6 239.4L98.1 241.2L97.2 244.8L95.8 246.1L89.4 245.0L86.2 246.1L75.3 247.1L69.5 246.2L55.6 246.9L54.3 243.3L51.5 240.6L43.6 238.1L41.5 234.7L39.8 233.0L35.2 229.9L35.7 227.8L37.9 225.1L41.8 224.3L42.4 223.6L39.6 220.5L40.6 215.5L39.8 213.1L43.9 209.9L45.6 206.9L48.3 204.7L46.7 202.1L47.7 199.8L49.8 197.6L52.8 198.0L55.7 199.8L62.6 202.1L67.8 205.3L69.2 205.6L70.0 203.2L77.6 199.1L81.0 198.5L84.0 197.1L94.1 201.1L100.2 201.2L106.7 202.3L111.4 204.6L114.1 203.7L114.5 204.7L113.1 208.5L113.6 212.2L115.7 214.5L118.4 216.6L122.4 218.0L125.2 221.4L130.3 224.3L131.6 225.8L131.4 234.8Z" },
  { n: "Sidi Bou Zid", d: "M141.1 235.0L139.6 232.8L137.8 231.7L134.1 232.7L131.4 234.8L131.6 225.8L130.3 224.3L125.2 221.4L122.4 218.0L118.4 216.6L115.7 214.5L113.6 212.2L113.1 208.5L114.5 204.7L114.1 203.7L111.4 204.6L106.7 202.3L100.2 201.2L94.1 201.1L84.0 197.1L99.4 188.3L99.9 187.8L97.9 185.4L103.2 177.9L105.2 178.2L110.8 175.9L113.1 174.2L112.1 167.8L112.6 163.2L111.2 162.1L106.6 160.6L105.4 159.2L106.7 154.8L109.5 151.9L110.7 148.9L114.0 146.6L116.1 144.1L116.5 141.6L119.8 140.7L124.4 141.1L126.6 144.2L125.6 150.3L126.2 151.7L130.9 156.1L134.7 156.7L138.6 160.7L140.3 163.2L143.1 164.5L147.7 165.4L153.3 167.1L157.3 166.0L158.0 166.8L160.3 174.5L161.8 176.8L157.1 187.8L150.0 199.7L148.0 204.4L147.9 206.3L148.9 208.6L157.0 209.7L162.1 212.2L162.8 213.5L161.2 217.7L158.3 219.3L156.5 221.1L153.6 221.4L148.6 225.1L143.0 227.4L141.3 229.7L144.0 233.2L143.9 235.7L141.1 235.0Z" },
  { n: "Siliana", d: "M96.9 68.2L101.9 73.0L103.4 73.9L109.3 72.4L114.4 75.2L115.7 75.2L118.1 70.8L120.1 68.8L125.5 68.3L128.2 69.3L131.3 71.4L137.3 68.9L141.0 68.5L142.1 72.6L140.2 76.6L137.8 79.2L131.5 83.0L131.7 84.0L135.2 87.0L141.0 88.8L142.4 90.6L142.8 93.6L141.0 97.1L127.7 108.3L126.4 109.9L126.9 114.5L126.0 118.2L127.4 120.3L127.3 122.1L124.6 123.0L122.0 124.6L119.3 124.8L114.9 123.3L113.4 123.8L113.4 125.3L121.7 135.5L124.4 141.1L119.8 140.7L116.5 141.6L115.0 138.7L111.0 136.3L108.7 135.6L107.5 133.1L104.1 131.2L101.3 131.6L96.3 124.8L97.2 121.9L97.5 115.5L98.2 113.7L100.4 111.9L101.6 108.3L104.0 105.3L105.0 102.2L105.4 98.8L102.9 94.9L99.2 92.9L97.9 91.4L97.8 86.5L93.8 79.5L94.7 76.4L93.9 73.4L91.1 69.0L94.9 67.8L96.9 68.2Z" },
  { n: "Mahdia", d: "M221.1 134.2L222.7 137.5L225.6 138.3L223.9 139.9L223.3 143.8L223.6 147.2L222.8 148.7L223.2 151.5L227.0 156.5L230.7 158.6L230.7 160.1L227.7 161.2L226.6 163.6L224.7 165.2L223.1 168.8L221.9 169.9L218.0 168.9L216.2 165.9L214.0 164.0L213.0 165.4L210.4 165.2L208.5 158.7L206.4 156.6L204.8 159.6L202.9 160.5L197.3 158.9L194.6 161.5L193.9 164.0L191.7 165.9L184.8 169.3L183.1 169.5L179.9 167.7L172.8 166.6L172.4 161.8L170.4 158.6L170.3 153.4L169.2 150.5L171.4 144.3L173.6 140.9L172.6 137.2L173.2 135.7L177.1 133.9L176.9 137.5L180.4 140.3L182.4 139.8L185.1 140.4L187.1 144.1L190.7 145.7L191.8 145.5L193.1 143.1L194.6 142.2L195.5 139.2L202.8 141.5L207.1 142.3L210.5 142.2L211.8 139.6L215.9 136.2L221.1 134.2Z" },
  { n: "Monastir", d: "M197.6 121.7L200.8 117.4L204.0 118.8L207.7 117.4L210.1 118.9L209.1 121.4L210.2 124.1L218.4 127.3L220.8 127.0L223.6 130.2L221.2 131.2L221.1 134.2L215.9 136.2L211.8 139.6L210.5 142.2L207.1 142.3L202.8 141.5L195.5 139.2L192.5 138.4L191.7 140.5L189.5 140.7L188.0 139.4L188.5 137.5L191.4 135.5L190.6 133.8L192.0 132.4L195.5 131.3L197.0 130.2L197.9 125.8L197.6 121.7Z" },
  { n: "Kairouan", d: "M177.1 133.9L173.2 135.7L172.6 137.2L173.6 140.9L171.4 144.3L169.2 150.5L170.3 153.4L170.4 158.6L172.4 161.8L172.8 166.6L169.2 167.9L166.7 170.2L163.5 174.0L161.8 176.8L160.3 174.5L158.0 166.8L157.3 166.0L153.3 167.1L147.7 165.4L143.1 164.5L140.3 163.2L138.6 160.7L134.7 156.7L130.9 156.1L126.2 151.7L125.6 150.3L126.6 144.2L124.4 141.1L121.7 135.5L113.4 125.3L113.4 123.8L114.9 123.3L119.3 124.8L122.0 124.6L124.6 123.0L127.3 122.1L127.4 120.3L126.0 118.2L126.9 114.5L126.4 109.9L127.7 108.3L141.0 97.1L144.2 97.7L151.8 96.8L154.4 98.2L156.8 98.6L160.5 101.2L161.6 99.2L162.2 95.8L164.0 96.1L166.8 93.0L170.5 91.7L168.5 95.5L168.5 96.6L172.0 98.3L173.5 101.3L172.3 107.6L171.1 110.1L168.2 113.8L168.0 115.5L175.2 129.6L177.1 133.9Z" },
  { n: "Sousse", d: "M190.1 75.0L189.5 75.9L187.2 85.1L187.0 93.1L187.4 95.6L189.9 103.1L192.3 106.2L193.9 107.4L195.6 112.4L200.8 117.4L197.6 121.7L197.9 125.8L197.0 130.2L195.5 131.3L192.0 132.4L190.6 133.8L191.4 135.5L188.5 137.5L188.0 139.4L189.5 140.7L191.7 140.5L192.5 138.4L195.5 139.2L194.6 142.2L193.1 143.1L191.8 145.5L190.7 145.7L187.1 144.1L185.1 140.4L182.4 139.8L180.4 140.3L176.9 137.5L177.1 133.9L175.2 129.6L168.0 115.5L168.2 113.8L171.1 110.1L172.3 107.6L173.5 101.3L172.0 98.3L168.5 96.6L168.5 95.5L170.5 91.7L173.2 90.3L174.2 87.6L174.2 85.0L179.3 83.6L178.7 80.9L179.9 79.6L180.0 74.0L183.8 73.3L186.5 74.1L188.9 73.1L190.1 75.0Z" },
  { n: "Zaghouan", d: "M155.6 53.7L156.9 56.0L158.6 57.4L159.8 57.0L164.0 58.6L171.6 65.1L173.4 68.1L175.9 66.5L178.4 66.0L178.4 71.3L178.9 73.5L180.0 74.0L179.9 79.6L178.7 80.9L179.3 83.6L174.2 85.0L174.2 87.6L173.2 90.3L170.5 91.7L166.8 93.0L164.0 96.1L162.2 95.8L161.6 99.2L160.5 101.2L156.8 98.6L154.4 98.2L151.8 96.8L144.2 97.7L141.0 97.1L142.8 93.6L142.4 90.6L141.0 88.8L135.2 87.0L131.7 84.0L131.5 83.0L137.8 79.2L140.2 76.6L142.1 72.6L141.0 68.5L141.8 66.6L145.0 61.8L148.6 58.8L151.1 57.6L153.7 52.7L155.6 53.7Z" },
  { n: "Kebili", d: "M53.3 365.7L52.5 363.1L51.1 344.6L50.3 342.2L37.9 322.5L36.5 321.6L33.8 321.8L31.2 320.7L24.2 315.6L16.5 313.7L14.9 311.9L14.0 308.3L14.0 298.2L27.4 291.7L66.7 260.5L70.2 256.2L75.3 247.1L86.2 246.1L89.4 245.0L95.8 246.1L97.2 244.8L98.1 241.2L102.6 239.4L104.7 239.8L113.1 238.5L114.1 240.8L118.7 244.6L113.8 249.0L113.0 250.6L112.7 256.9L113.2 260.3L115.0 265.8L116.7 269.4L120.0 275.2L124.8 277.8L127.3 281.2L129.6 281.4L132.7 284.5L133.6 286.2L131.3 290.8L131.4 293.2L136.5 297.8L139.9 303.8L143.4 307.6L148.3 312.5L154.4 313.8L155.4 315.1L155.4 320.8L154.3 324.0L154.0 325.8L157.5 328.9L159.3 331.5L156.7 333.5L157.1 337.3L158.1 340.4L155.4 344.1L155.3 349.7L157.9 354.2L157.9 355.6L154.6 354.3L147.7 348.8L144.3 345.3L141.3 344.6L136.0 345.7L132.1 348.8L129.8 349.9L54.5 365.4L53.3 365.7Z" },
  { n: "Tataouine", d: "M236.9 384.4L217.1 394.4L215.3 396.3L212.9 402.3L210.8 404.5L205.1 408.2L201.5 406.9L200.0 408.5L199.6 414.6L198.8 417.1L196.1 419.7L194.3 423.5L192.3 425.4L188.7 426.8L181.5 426.8L178.2 429.5L173.9 437.3L169.8 442.0L168.8 443.8L168.2 450.0L173.2 462.9L175.3 470.9L177.4 475.2L177.5 482.2L179.2 487.5L178.3 493.2L174.3 501.5L168.4 508.4L161.6 519.6L153.5 530.3L151.8 531.3L145.1 532.2L130.4 540.0L99.1 400.3L97.5 397.8L62.9 372.7L55.0 367.6L53.3 365.7L54.5 365.4L129.8 349.9L132.1 348.8L136.0 345.7L141.3 344.6L144.3 345.3L147.7 348.8L154.6 354.3L157.9 355.6L157.9 354.2L155.3 349.7L155.4 344.1L158.1 340.4L157.1 337.3L156.7 333.5L159.3 331.5L157.5 328.9L154.0 325.8L154.3 324.0L159.8 323.8L164.9 322.2L168.2 318.6L173.6 318.9L181.2 315.1L192.3 309.9L195.6 310.0L200.6 309.3L201.4 310.1L200.5 312.2L198.9 313.2L201.9 315.4L206.2 316.0L224.0 324.0L225.1 325.1L226.0 328.7L227.1 330.2L232.3 334.2L232.8 336.0L231.3 341.9L231.7 348.5L231.4 353.0L248.6 366.6L252.5 366.8L251.7 369.1L249.4 370.8L245.5 372.5L240.9 376.5L236.9 384.4Z" }
];

const API_URL = "http://localhost:3000"; // à adapter à votre backend

const clean = (v = "") =>
  ` ${v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim()} `;

// Localités ou variantes d'écriture -> gouvernorat (à compléter selon vos données)
const LOCALITES = {
  rades: "Ben Arous", "ezzahra": "Ben Arous", "hammam lif": "Ben Arous", megrine: "Ben Arous",
  "el manar": "Tunis", "la marsa": "Tunis", carthage: "Tunis", "le bardo": "Tunis",
  kef: "Le Kef", manouba: "Manubah", hammamet: "Nabeul", djerba: "Médenine"
};

// "7100 Kef", "2092 El Manar Tunis" ou "Radès" donnent la clé du bon gouvernorat
const normalize = (v = "") => {
  const texte = clean(v);
  const gov =
    TUNISIA_MAP_PATHS.find((p) => texte.includes(clean(p.n)))?.n ||
    Object.entries(LOCALITES).find(([loc]) => texte.includes(clean(loc)))?.[1];
  return clean(gov || v).replace(/ /g, "");
};

// Position du marqueur : centre du rectangle englobant le tracé du gouvernorat
const getCenter = (d) => {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};

const timeAgo = (date) => {
  if (!date) return "—";
  const min = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.floor(min / 60)} h`;
  return `il y a ${Math.floor(min / 1440)} j`;
};

const ACTIVITY_STYLES = {
  device_offline: { Icon: WifiOff, bg: "#331716", color: "#F26B63" },
  firmware: { Icon: Upload, bg: "#1A2747", color: "#9DB5FF" },
  assignment: { Icon: Link2, bg: "#1B212A", color: "#A3ACBA" },
  reclamation_resolved: { Icon: CheckCircle2, bg: "#12291F", color: "#3DBE85" }
};

const VueGlobaleSuper = ({ setActivePage }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selectedGov, setSelectedGov] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const loadDashboard = useCallback(async (signal) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/super-admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
        signal
      });
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      setData(await res.json());
      setError("");
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    }
  }, []);

  // Chargement initial puis actualisation toutes les 30 secondes
  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    const timer = setInterval(() => loadDashboard(controller.signal), 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [loadDashboard]);

  const instituts = data?.instituts || [];
  const reclamations = data?.reclamations || { ouvertes: 0, plusAncienne: null, recentes: [] };
  const iot = { total: 0, online: 0, updating: 0, offline: 0, nonAffectes: 0, ...data?.iot };
  const firmware = { version: null, total: 0, aJour: 0, enAttente: 0, echecs: 0, ...data?.firmware };
  const activites = data?.activites || [];
  const deploiement = firmware.total ? Math.round((firmware.aJour / firmware.total) * 100) : 0;

  const stats = {
    instituts: instituts.length,
    institutsActifs: instituts.filter((i) => i.actif).length,
    admins: data?.admins?.total || 0,
    onlineAdmins: data?.admins?.online || 0,
    reclamationsOuvertes: reclamations.ouvertes
  };

  // Formatted date in French for header
  const todayFormatted = useMemo(() => {
    const d = new Date();
    const str = d.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, []);

  // Instituts regroupés par gouvernorat
  const govMap = useMemo(() => {
    const map = {};
    (data?.instituts || []).forEach((inst) => {
      const key = normalize(inst.ville || "Autre");
      const gouvernorat = TUNISIA_MAP_PATHS.find((p) => normalize(p.n) === key)?.n;
      if (!map[key]) map[key] = { key, ville: gouvernorat || inst.ville || "Autre", instituts: [] };
      map[key].instituts.push(inst);
    });
    return map;
  }, [data]);

  const statsParVille = Object.values(govMap)
    .map((g) => ({ ...g, count: g.instituts.length }))
    .sort((a, b) => b.count - a.count);

  const govsCouverts = statsParVille.filter((g) =>
    TUNISIA_MAP_PATHS.some((p) => normalize(p.n) === g.key)
  );

  const totalGeolocalises = instituts.filter((i) => i.latitude != null && i.longitude != null).length;
  const totalSansCoords = instituts.length - totalGeolocalises;
  const pourcentageGeoloc = instituts.length ? Math.round((totalGeolocalises / instituts.length) * 100) : 0;

  const activeKey = selectedGov || govsCouverts[0]?.key;
  const currentGov = govMap[activeKey];

  // Marqueurs générés à partir des données, étiquettes empilées à droite sans chevauchement
  let lastY = -20;
  const markers = govsCouverts
    .map((g) => {
      const path = TUNISIA_MAP_PATHS.find((p) => normalize(p.n) === g.key);
      return { ...g, ...getCenter(path.d) };
    })
    .sort((a, b) => a.y - b.y)
    .map((m) => {
      lastY = Math.max(m.y, lastY + 34);
      const short = m.count > 1 ? `${m.count} instituts` : m.instituts[0].sigle || m.instituts[0].nom;
      return { ...m, ly: lastY, short };
    });

  return (
    <div className="vg-container">
      {/* ── HEADER ── */}
      <div className="vg-header-row">
        <div className="vg-header-title-block">
          <h1 className="vg-header-title">Vue globale</h1>
          <p className="vg-header-subtitle">
            {todayFormatted} · tous les établissements et le parc IoT.
          </p>
        </div>
        <div className="vg-header-actions">
          <button
            type="button"
            className="vg-btn-ghost"
            onClick={() => setActivePage("admins")}
          >
            Gérer les accès
          </button>
          <button
            type="button"
            className="vg-btn-primary"
            onClick={() => setActivePage("instituts")}
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Nouvel institut</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="vg-alert-banner" role="alert">
          <AlertTriangle size={20} color="#F26B63" strokeWidth={2} />
          <p>Impossible de charger les données : {error}</p>
          <span className="vg-alert-link" onClick={() => loadDashboard()}>Réessayer</span>
        </div>
      )}

      {/* ── BANNIÈRE D'ALERTE RÉCLAMATIONS ── */}
      {stats.reclamationsOuvertes > 0 && (
        <div className="vg-alert-banner" role="status">
          <AlertTriangle size={20} color="#F0A04B" strokeWidth={2} />
          <p>
            <strong style={{ color: "#F0A04B" }}>
              {stats.reclamationsOuvertes} réclamations ouvertes
            </strong>{" "}
            attendent une réponse.
            {reclamations.plusAncienne && ` La plus ancienne : ${timeAgo(reclamations.plusAncienne)}.`}
          </p>
          <span
            className="vg-alert-link"
            onClick={() => setActivePage("reclamations")}
          >
            Traiter les réclamations →
          </span>
        </div>
      )}

      {/* ── 4 CARTES KPI ── */}
      <div className="vg-kpi-grid">
        {/* KPI 1 : Instituts */}
        <section
          className="vg-kpi-card"
          onClick={() => setActivePage("instituts")}
        >
          <div className="vg-kpi-top">
            <h2 className="vg-kpi-label">Instituts</h2>
            <div
              className="vg-kpi-icon-box"
              style={{ background: "#1A2747", color: "#9DB5FF" }}
            >
              <School size={16} strokeWidth={1.75} />
            </div>
          </div>
          <span className="vg-kpi-value">{stats.instituts}</span>
          <div className="vg-kpi-footer">
            <span>Dans {govsCouverts.length} gouvernorats · {stats.institutsActifs} actifs</span>
          </div>
        </section>

        {/* KPI 2 : Administrateurs */}
        <section
          className="vg-kpi-card"
          onClick={() => setActivePage("admins")}
        >
          <div className="vg-kpi-top">
            <h2 className="vg-kpi-label">Administrateurs</h2>
            <div
              className="vg-kpi-icon-box"
              style={{ background: "#1A2747", color: "#9DB5FF" }}
            >
              <Users size={16} strokeWidth={1.75} />
            </div>
          </div>
          <span className="vg-kpi-value">{stats.admins}</span>
          <div className="vg-kpi-footer">
            <span
              className="vg-dot"
              style={{ background: "#3DBE85" }}
            />
            <span>{stats.onlineAdmins} actif maintenant</span>
          </div>
        </section>

        {/* KPI 3 : Devices en ligne */}
        <section
          className="vg-kpi-card"
          onClick={() => setActivePage("devices")}
        >
          <div className="vg-kpi-top">
            <h2 className="vg-kpi-label">Devices en ligne</h2>
            <div
              className="vg-kpi-icon-box"
              style={{ background: "#12291F", color: "#3DBE85" }}
            >
              <Cpu size={16} strokeWidth={1.75} />
            </div>
          </div>
          <span className="vg-kpi-value">{iot.online} / {iot.total}</span>
          <div className="vg-kpi-footer">
            <span
              className="vg-dot"
              style={{ background: "#F26B63" }}
            />
            <span>{iot.offline} hors ligne</span>
          </div>
        </section>

        {/* KPI 4 : Réclamations ouvertes */}
        <section
          className="vg-kpi-card"
          onClick={() => setActivePage("reclamations")}
        >
          <div className="vg-kpi-top">
            <h2 className="vg-kpi-label">Réclamations ouvertes</h2>
            <div
              className="vg-kpi-icon-box"
              style={{ background: "#2B1F10", color: "#F0A04B" }}
            >
              <AlertTriangle size={16} strokeWidth={1.75} />
            </div>
          </div>
          <span className="vg-kpi-value">{stats.reclamationsOuvertes}</span>
          <div className="vg-kpi-footer">
            <span
              className="vg-dot"
              style={{ background: "#F0A04B" }}
            />
            <span>À traiter</span>
          </div>
        </section>
      </div>

      {/* ── ROW 1 : CARTE INTERACTIVE + ÉTAT DU PARC & RÉCLAMATIONS ── */}
      <div className="vg-split-row">
        {/* CARTE TUNISIE */}
        <section className="vg-map-card">
          <div className="vg-card-header">
            <MapPin size={18} color="#8590A0" strokeWidth={1.75} />
            <h2>Répartition par gouvernorat</h2>
            <span className="vg-card-header-badge">
              {stats.instituts} instituts · {govsCouverts.length} gouvernorats couverts sur 24
            </span>
            <button
              className="vg-btn-ghost"
              style={{ height: 32, padding: "0 10px", fontSize: 12, marginLeft: 8 }}
              onClick={() => setShowDetailsModal(true)}
            >
              <BarChart3 size={13} style={{ marginRight: 4 }} />
              Détails
            </button>
          </div>

          <div className="vg-map-inner">
            {/* SVG TUNISIE CANVAS */}
            <div className="vg-map-canvas-box">
              <svg
                viewBox="-4 -4 380 552"
                width="100%"
                height="100%"
                role="img"
                aria-label="Carte de la Tunisie avec gouvernorats"
                style={{ display: "block" }}
              >
                {/* Chemins SVG des gouvernorats */}
                {TUNISIA_MAP_PATHS.map((gov) => {
                  const key = normalize(gov.n);
                  const hasInst = Boolean(govMap[key]);
                  const isSelected = key === activeKey;
                  return (
                    <path
                      key={gov.n}
                      d={gov.d}
                      fill={
                        isSelected
                          ? "#2A4A99"
                          : hasInst
                            ? "#1F3366"
                            : "#1B212A"
                      }
                      stroke={
                        isSelected
                          ? "#8AA8FF"
                          : hasInst
                            ? "#3B66E0"
                            : "#2C3440"
                      }
                      strokeWidth={isSelected ? 1.6 : hasInst ? 1.2 : 0.8}
                      strokeLinejoin="round"
                      style={{
                        cursor: hasInst ? "pointer" : "default",
                        transition: "fill 0.15s ease, stroke 0.15s ease"
                      }}
                      onClick={() => {
                        if (hasInst) setSelectedGov(key);
                      }}
                    >
                      <title>{gov.n}</title>
                    </path>
                  );
                })}

                {/* Marqueurs et lignes de renvoi */}
                {markers.map((m) => {
                  const isSel = m.key === activeKey;
                  return (
                    <g
                      key={m.key}
                      onClick={() => setSelectedGov(m.key)}
                      style={{ cursor: "pointer" }}
                    >
                      <line
                        x1={m.x}
                        y1={m.y}
                        x2={284}
                        y2={m.ly - 4}
                        stroke="#5A6478"
                        strokeWidth="1"
                      />
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r={isSel ? 11 : 8}
                        fill={isSel ? "#B3C6FF" : "#8AA8FF"}
                        opacity="0.25"
                      />
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r="4.5"
                        fill={isSel ? "#B3C6FF" : "#8AA8FF"}
                        stroke="#10141A"
                        strokeWidth="2"
                      />
                      <text
                        x={290}
                        y={m.ly}
                        fontFamily="'IBM Plex Sans', sans-serif"
                        fontSize="12"
                        fontWeight="600"
                        fill="#E8EBF0"
                      >
                        {m.short}
                      </text>
                      <text
                        x={290}
                        y={m.ly + 14}
                        fontFamily="'IBM Plex Sans', sans-serif"
                        fontSize="11"
                        fill="#A3ACBA"
                      >
                        {m.ville}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* LÉGENDE DE LA CARTE */}
              <div className="vg-map-legend">
                <span className="vg-legend-item">
                  <span
                    style={{
                      width: 12,
                      height: 10,
                      borderRadius: 2,
                      background: "#1F3366",
                      border: "1px solid #3B66E0"
                    }}
                  />
                  <span>Avec institut</span>
                </span>
                <span className="vg-legend-item">
                  <span
                    style={{
                      width: 12,
                      height: 10,
                      borderRadius: 2,
                      background: "#1B212A",
                      border: "1px solid #2C3440"
                    }}
                  />
                  <span>Sans institut</span>
                </span>
                <span className="vg-legend-item">
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      margin: "0 1px",
                      borderRadius: 5,
                      background: "#8AA8FF"
                    }}
                  />
                  <span>Institut</span>
                </span>
              </div>
            </div>

            {/* VOLET GOUVERNORATS */}
            <div className="vg-map-gov-side">
              <span className="vg-gov-eyebrow">Gouvernorats</span>
              <div className="vg-gov-list">
                {statsParVille.map((g) => {
                  const isActive = g.key === activeKey;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      className={`vg-gov-btn ${isActive ? "active" : ""}`}
                      onClick={() => setSelectedGov(g.key)}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          background: isActive ? "#B3C6FF" : "#3B66E0",
                          flexShrink: 0
                        }}
                      />
                      <span>{g.ville}</span>
                      <span className="vg-gov-count">{g.count}</span>
                    </button>
                  );
                })}
              </div>

              {/* ENCART RÉSUMÉ DU GOUVERNORAT SÉLECTIONNÉ */}
              {currentGov && (
                <div className="vg-selected-inst-box">
                  <div className="vg-inst-header-line">
                    <span className="vg-inst-title">{currentGov.ville}</span>
                    <span className="vg-inst-count-pill">{currentGov.instituts.length} institut(s)</span>
                  </div>
                  {currentGov.instituts.map((i) => (
                    <div className="vg-inst-sub-block" key={i.id}>
                      <span className="vg-inst-fullname">{i.nom}</span>
                      <span className="vg-inst-admin">{i.admin?.nom || "Aucun admin"}</span>
                    </div>
                  ))}
                  <div className="vg-inst-stats-row">
                    {[
                      ["Devices", "devices", undefined],
                      ["En ligne", "devicesOnline", "#3DBE85"],
                      ["Réclam.", "reclamationsOuvertes", "#F0A04B"]
                    ].map(([label, field, color]) => (
                      <div className="vg-mini-metric" key={field}>
                        <span className="vg-mini-metric-label">{label}</span>
                        <span className="vg-mini-metric-val" style={{ color }}>
                          {currentGov.instituts.reduce((t, i) => t + (i[field] || 0), 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <span className="vg-action-link" onClick={() => setActivePage("instituts")}>
                    Ouvrir l'institut →
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PANNEAU DROIT : PARC IOT + RÉCLAMATIONS RÉCENTES */}
        <div className="vg-right-stack">
          {/* ÉTAT DU PARC IOT */}
          <section className="vg-panel-card">
            <div className="vg-panel-card-header">
              <h2>État du parc IoT</h2>
              <span
                className="vg-action-link"
                onClick={() => setActivePage("devices")}
              >
                Devices
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span
                style={{
                  fontSize: 28,
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  fontFamily: "var(--sc-font-mono, monospace)"
                }}
              >
                {iot.total}
              </span>
              <span style={{ color: "#A3ACBA", fontSize: 13 }}>
                devices installés
              </span>
            </div>

            {/* Barre segmentée */}
            <div className="vg-iot-segmented-bar">
              <span style={{ flex: iot.online, background: "#3DBE85" }} />
              <span style={{ flex: iot.updating, background: "#F0A04B" }} />
              <span style={{ flex: iot.offline, background: "#F26B63" }} />
            </div>

            {/* Légende détaillée */}
            <div className="vg-iot-stats-list">
              <div className="vg-iot-stat-item">
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    background: "#3DBE85"
                  }}
                />
                <span>En ligne</span>
                <span>{iot.online}</span>
              </div>
              <div className="vg-iot-stat-item">
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    background: "#F0A04B"
                  }}
                />
                <span>Mise à jour OTA en cours</span>
                <span>{iot.updating}</span>
              </div>
              <div className="vg-iot-stat-item">
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    background: "#F26B63"
                  }}
                />
                <span>Hors ligne &gt; 15 min</span>
                <span>{iot.offline}</span>
              </div>
            </div>
          </section>

          {/* RÉCLAMATIONS RÉCENTES */}
          <section className="vg-panel-card" style={{ flex: 1 }}>
            <div className="vg-panel-card-header">
              <h2>Réclamations récentes</h2>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#F26B63",
                  background: "#331716",
                  borderRadius: 10,
                  padding: "1px 8px"
                }}
              >
                {stats.reclamationsOuvertes}
              </span>
            </div>

            <div className="vg-reclamations-list">
              {reclamations.recentes.length === 0 && (
                <span className="vg-rec-meta">Aucune réclamation récente.</span>
              )}
              {reclamations.recentes.map((r) => (
                <div key={r.id} className="vg-rec-item" onClick={() => setActivePage("reclamations")}>
                  <span className="vg-rec-dot" />
                  <div className="vg-rec-content">
                    <span className="vg-rec-subject">{r.objet}</span>
                    <span className="vg-rec-meta">
                      {[r.institut, r.deviceId, timeAgo(r.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: "auto", paddingTop: 8 }}>
              <span
                className="vg-action-link"
                onClick={() => setActivePage("reclamations")}
              >
                Voir les {stats.reclamationsOuvertes} réclamations
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* ── ROW 2 : TABLE INSTITUTS + OTA & ACTIVITÉ RÉCENTE ── */}
      <div className="vg-split-row">
        {/* TABLEAU DES INSTITUTS */}
        <section className="vg-table-card">
          <div className="vg-card-header">
            <h2>Instituts</h2>
            <span
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: "#A3ACBA",
                background: "#1B212A",
                borderRadius: 10,
                padding: "1px 8px"
              }}
            >
              {instituts.length}
            </span>
            <div style={{ flex: 1 }} />
            <span
              className="vg-action-link"
              onClick={() => setActivePage("instituts")}
            >
              Voir tout
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="vg-instituts-table">
              <thead>
                <tr>
                  <th scope="col">Institut</th>
                  <th scope="col">Gouvernorat</th>
                  <th scope="col" style={{ textAlign: "right" }}>Devices</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody>
                {instituts.slice(0, 5).map((inst) => (
                  <tr
                    key={inst.id}
                    onClick={() => setActivePage("instituts")}
                    style={{ cursor: "pointer" }}
                  >
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span className="vg-inst-logo-badge">
                          {inst.sigle || inst.nom?.slice(0, 5).toUpperCase()}
                        </span>
                        <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                          <span style={{ color: "#E8EBF0", fontWeight: 500 }}>
                            {inst.nom}
                          </span>
                          <span style={{ fontSize: 12, color: "#8590A0" }}>
                            {inst.admin?.nom || "Aucun admin"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: "#A3ACBA" }}>{inst.ville}</td>
                    <td
                      style={{
                        textAlign: "right",
                        fontFamily: "var(--sc-font-mono, monospace)",
                        fontSize: 13,
                        color: "#A3ACBA"
                      }}
                    >
                      {inst.devices ?? 0}
                    </td>
                    <td>
                      <span className={`vg-status-pill ${inst.actif ? "active" : "inactive"}`}>
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            border: `1.5px solid ${inst.actif ? "#3DBE85" : "#8590A0"}`,
                            boxSizing: "border-box"
                          }}
                        />
                        {inst.actif ? "Actif" : "Inactif"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PANNEAU DROIT : FIRMWARE OTA + ACTIVITÉ RÉCENTE */}
        <div className="vg-right-stack">
          {/* FIRMWARE OTA */}
          <section className="vg-panel-card">
            <div className="vg-panel-card-header">
              <h2>Firmware OTA</h2>
              <span
                style={{
                  fontFamily: "var(--sc-font-mono, monospace)",
                  fontSize: 12,
                  color: "#9DB5FF",
                  background: "#1A2747",
                  borderRadius: 10,
                  padding: "2px 8px"
                }}
              >
                {firmware.version || "—"}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 13
              }}
            >
              <span style={{ color: "#A3ACBA" }}>Déploiement</span>
              <span style={{ fontFamily: "var(--sc-font-mono, monospace)" }}>
                {deploiement} %
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Déploiement du firmware"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={deploiement}
              style={{
                height: 8,
                borderRadius: 4,
                background: "#1F252E",
                overflow: "hidden"
              }}
            >
              <div
                style={{
                  width: `${deploiement}%`,
                  height: "100%",
                  borderRadius: 4,
                  background: "#3B66E0"
                }}
              />
            </div>

            <span style={{ fontSize: 12, color: "#8590A0" }}>
              {firmware.aJour} devices à jour · {firmware.enAttente} en attente · {firmware.echecs} échecs
            </span>

            <span
              className="vg-action-link"
              onClick={() => setActivePage("ota")}
            >
              Gérer les déploiements →
            </span>
          </section>

          {/* ACTIVITÉ RÉCENTE */}
          <section className="vg-panel-card" style={{ flex: 1 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
              Activité récente
            </h2>
            <ol
              style={{
                margin: 0,
                padding: 0,
                listStyle: "none",
                display: "flex",
                flexDirection: "column",
                gap: 14
              }}
            >
              {activites.length === 0 && (
                <li style={{ fontSize: 12, color: "#8590A0" }}>Aucune activité récente.</li>
              )}
              {activites.map((a) => {
                const { Icon, bg, color } = ACTIVITY_STYLES[a.type] || ACTIVITY_STYLES.assignment;
                return (
                  <li key={a.id} style={{ display: "flex", gap: 12 }}>
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: bg,
                        color,
                        flexShrink: 0
                      }}
                    >
                      <Icon size={14} strokeWidth={2} />
                    </span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                      <span style={{ fontSize: 13, color: "#E8EBF0" }}>{a.message}</span>
                      <span style={{ fontSize: 12, color: "#8590A0" }}>{timeAgo(a.createdAt)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>

      {/* ── MODALE DÉTAILS ANALYSE GÉOGRAPHIQUE ── */}
      {showDetailsModal && (
        <div
          className="details-modal-overlay"
          onClick={() => setShowDetailsModal(false)}
        >
          <div
            className="details-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div className="details-modal-header">
              <div>
                <h2>Analyse Géographique</h2>
                <p>Répartition territoriale et couverture nationale</p>
              </div>
              <button
                type="button"
                className="vg-btn-ghost"
                style={{ width: 32, height: 32, padding: 0, justifyContent: "center" }}
                onClick={() => setShowDetailsModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {/* STATS RAPIDES */}
            <div className="details-stats-grid">
              <div className="details-stat-box">
                <Building2 size={18} color="#9DB5FF" />
                <div>
                  <h3>{stats.instituts}</h3>
                  <p>Instituts</p>
                </div>
              </div>
              <div className="details-stat-box">
                <Globe size={18} color="#3DBE85" />
                <div>
                  <h3>{totalGeolocalises}</h3>
                  <p>Cartographiés</p>
                </div>
              </div>
              <div className="details-stat-box">
                <MapPin size={18} color="#F26B63" />
                <div>
                  <h3>{totalSansCoords}</h3>
                  <p>Sans GPS</p>
                </div>
              </div>
              <div className="details-stat-box">
                <TrendingUp size={18} color="#F0A04B" />
                <div>
                  <h3>{pourcentageGeoloc}%</h3>
                  <p>Couverture</p>
                </div>
              </div>
            </div>

            {/* CLASSEMENT DES VILLES */}
            <div style={{ padding: "20px 24px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 16
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Award size={16} color="#8AA8FF" />
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    Gouvernorats avec établissements
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 12,
                    color: "#A3ACBA",
                    fontFamily: "var(--sc-font-mono, monospace)"
                  }}
                >
                  {govsCouverts.length} gouvernorats
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {statsParVille.map((item, index) => {
                  const percentage = Math.round((item.count / (stats.instituts || 1)) * 100);
                  return (
                    <div
                      key={index}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 14px",
                        background: "#1B212A",
                        border: "1px solid #262D38",
                        borderRadius: 8
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--sc-font-mono, monospace)",
                          fontSize: 12,
                          color: "#8590A0",
                          width: 24
                        }}
                      >
                        #{index + 1}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 13,
                            marginBottom: 4
                          }}
                        >
                          <span style={{ fontWeight: 500, color: "#E8EBF0" }}>
                            {item.ville}
                          </span>
                          <span style={{ color: "#A3ACBA", fontSize: 12 }}>
                            {item.count} institut(s)
                          </span>
                        </div>
                        <div
                          style={{
                            height: 4,
                            background: "#151A21",
                            borderRadius: 2,
                            overflow: "hidden"
                          }}
                        >
                          <div
                            style={{
                              width: `${percentage}%`,
                              height: "100%",
                              background: "#3B66E0",
                              borderRadius: 2
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* FOOTER */}
            <div className="details-modal-footer">
              <button
                type="button"
                className="vg-btn-ghost"
                onClick={() => setShowDetailsModal(false)}
              >
                Fermer
              </button>
              <button
                type="button"
                className="vg-btn-primary"
                onClick={() => {
                  setShowDetailsModal(false);
                  setActivePage("instituts");
                }}
              >
                <ArrowUpRight size={14} />
                <span>Gérer les instituts</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VueGlobaleSuper;