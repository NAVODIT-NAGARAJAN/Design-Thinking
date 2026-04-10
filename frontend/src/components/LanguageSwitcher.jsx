import { useLanguage } from '../context/LanguageContext';

export default function LanguageSwitcher() {
  const { lang, switchLanguage, LANGUAGES } = useLanguage();

  return (
    <select
      value={lang}
      onChange={(e) => switchLanguage(e.target.value)}
      className="bg-white border hover:border-green-500 rounded px-2 py-1 text-sm text-gray-700 shadow focus:outline-none focus:ring-2 focus:ring-green-500"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  );
}
