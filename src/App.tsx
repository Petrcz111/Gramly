import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { LanguageProvider } from '@/i18n';
import { Header } from '@/components/Header';
import { RecipeList } from '@/pages/RecipeList';
import { RecipeDetail } from '@/pages/RecipeDetail';
import { RecipeEditor } from '@/pages/RecipeEditor';

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Header />
        <main className="mx-auto max-w-[1100px] px-4 pt-4 pb-16 sm:px-6 sm:pt-6">
          <Routes>
            <Route path="/" element={<RecipeList />} />
            <Route path="/recipe/new" element={<RecipeEditor />} />
            <Route path="/recipe/:id" element={<RecipeDetail />} />
            <Route path="/recipe/:id/edit" element={<RecipeEditor />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </BrowserRouter>
    </LanguageProvider>
  );
}
