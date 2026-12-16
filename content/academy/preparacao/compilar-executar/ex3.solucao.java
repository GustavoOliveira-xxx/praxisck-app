import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String classe = sc.nextLine();
        // javac recebe o ARQUIVO
        System.out.println("javac " + classe + ".java");
        // java recebe o NOME DA CLASSE
        System.out.println("java " + classe);
    }
}
