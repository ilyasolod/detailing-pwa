import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="solvik-site min-h-screen flex items-center justify-center bg-[#0B0D0C] p-6 text-center text-[#F2F4F0]">
      <div className="s-card max-w-md w-full p-8 space-y-4">
        <div className="font-mono-tag text-xs uppercase tracking-wider text-zinc-500">
          404 • Студия не найдена
        </div>
        <h1 className="text-2xl font-extrabold text-white">
          Детейлинг-центр не зарегистрирован
        </h1>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Проверьте правильность ссылки или выберите один из подключённых
          детейлинг-центров на главной странице.
        </p>
        <Link
          href="/"
          className="s-btn-brand inline-flex h-11 items-center justify-center px-6 text-xs"
        >
          К списку студий →
        </Link>
      </div>
    </div>
  );
}
