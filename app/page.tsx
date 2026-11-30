import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col items-center justify-center py-12">
      <div className="max-w-2xl mx-auto px-4 text-center">
        <h1 className="text-3xl font-bold tracking-tight mb-4">Twiddl535</h1>
        <p className="text-gray-600 mb-8">
          A daily guessing game about members of the U.S. Congress.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/game"
            className="px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors"
          >
            Play Daily Game
          </Link>
          <Link
            href="/speedrun"
            className="px-6 py-3 border border-gray-300 text-gray-900 rounded-md font-medium hover:bg-gray-100 transition-colors"
          >
            Senate Speedrun
          </Link>
        </div>
      </div>
    </div>
  );
}